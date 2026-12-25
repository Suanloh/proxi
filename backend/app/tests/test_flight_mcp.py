from datetime import UTC, datetime
from uuid import uuid4

import pytest

from app.integrations.mcp.gateway import McpFlightGateway
from app.schs.authz import ActionRequest
from app.svcs.integrations import MCP_FLIGHT, IntegrationExecutionError


def test_fixed_flight_mcp_round_trip() -> None:
    request = ActionRequest(request_id=uuid4(), agent_id=uuid4(), session_id=uuid4(),
                            timestamp=datetime.now(UTC), integration_type=MCP_FLIGHT.kind,
                            action=MCP_FLIGHT.action, resource=MCP_FLIGHT.resource)
    gateway = McpFlightGateway()
    assert gateway.execute(request).model_dump() == {
        "status": "simulated", "flight": "PX 172", "origin": "KUL", "destination": "NRT", "fare_myr": 1290,
    }
    with pytest.raises(IntegrationExecutionError, match="Unsupported MCP flight action"):
        gateway.execute(request.model_copy(update={"resource": "flight-demo:other"}))