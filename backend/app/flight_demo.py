from uuid import UUID, uuid4

from .config import load_settings
from .core.events import operation_correlation
from .infra.creds.jwt import JwtCredentialCodec
from .infra.db.database import Database, database_url
from .infra.repos.sqlalchemy import agent_repository, policy_repository, repository
from .main import access_service
from .models.records import IntentInterpretation as IntentRecord, Task, User
from .schs.intent import IntentInterpretation, IntentProposal
from .svcs.identity import AgentIdentityService
from .svcs.integrations import MCP_FLIGHT
from .svcs.intent import IntentReview
from .svcs.monitoring import event_bus
from .svcs.policies import PolicyManagement


def provision(database: Database, owner_id: UUID, codec: JwtCredentialCodec) -> tuple[str, UUID]:
    objective = "Simulate flight PX 172 from KUL to NRT for MYR 1,290"
    interpretation = IntentInterpretation(
        task_objective=objective, task_description=objective,
        risk_indicators=["Fixed simulation only; no passenger data, payment, or external network"],
        interpretation_explanation="The demo adapter accepts one exact itinerary and requires owner review.",
        allowed_actions=[], prohibited_actions=[], approval_required_actions=[MCP_FLIGHT.action],
        resource_scope=[MCP_FLIGHT.resource], sensitive_resources=[],
    )
    proposal = IntentProposal(interpretation=interpretation, proposed_permissions=interpretation.permissions())
    with database.transaction() as session:
        identity = AgentIdentityService(agent_repository(session), repository(session, User),
                                        events=event_bus(session, operation_correlation()))
        agent = identity.register(owner_id, f"Flight booking demo {uuid4()}", MCP_FLIGHT.kind)
        intents = IntentReview(identity, repository(session, Task), repository(session, IntentRecord))
        stored = intents.record_proposal(owner_id, agent.id, objective, "flight-demo", proposal)
        policies = PolicyManagement(identity, intents, policy_repository(session))
        policy = policies.create(owner_id, agent.id, stored.id)
        policies.submit(owner_id, policy.id, policy.latest.version)
        access = access_service(session, identity, codec)
        bound = access.create_session(owner_id, agent.id, 3600)
        cap = access.grant_capability(owner_id, agent.id, bound.id, stored.task_id,
                                      MCP_FLIGHT.action, MCP_FLIGHT.resource, 3600)
        return ",".join(map(str, (agent.id, bound.id, stored.task_id, cap.id))), policy.id


def main() -> None:
    settings = load_settings()
    url = database_url(settings)
    if (settings.env != "development" or not settings.mcp_flight_demo_enabled or url is None
            or url.host not in {"127.0.0.1", "::1"} or url.query or settings.dev_identity_owner_id is None
            or settings.dev_identity_token is None or settings.credential_signing_key is None):
        raise SystemExit("Configure a loopback development database, local owner credentials, and PROXI_MCP_FLIGHT_DEMO_ENABLED=true.")
    database = Database(url)
    try:
        binding, policy_id = provision(database, settings.dev_identity_owner_id,
                                       JwtCredentialCodec(settings.credential_signing_key))
    finally:
        database.close()
    print(f"PROXI_FLIGHT_DEMO_BINDING={binding}")
    print(f"Review pending policy at /policies/{policy_id}. Session expires in one hour.")


if __name__ == "__main__":
    main()