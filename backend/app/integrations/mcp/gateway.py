import asyncio
from collections.abc import Callable
from datetime import timedelta

from mcp import types
from mcp.server import Server
from mcp.shared.memory import create_connected_server_and_client_session

from ...schs.authz import ActionRequest
from ...schs.integrations import CatalogResult, FlightResult
from ...svcs.integrations import MCP_CATALOG, MCP_FLIGHT, IntegrationExecutionError, ToolSpec
from ..local_agent.catalog import lookup_catalog

_TIMEOUT = 5


def catalog_server(lookup: Callable[[str], CatalogResult] = lookup_catalog) -> Server:
    server = Server(MCP_CATALOG.integration)

    @server.list_tools()
    async def tools() -> list[types.Tool]:
        return [types.Tool(
            name=MCP_CATALOG.tool,
            description="Look up the PROXI demo catalog entry.",
            inputSchema={"type": "object", "properties": {"resource": {"const": MCP_CATALOG.resource}},
                         "required": ["resource"], "additionalProperties": False},
            outputSchema=CatalogResult.model_json_schema(),
        )]

    @server.call_tool()
    async def call(name: str, arguments: dict) -> dict:
        if name != MCP_CATALOG.tool or arguments != {"resource": MCP_CATALOG.resource}:
            raise IntegrationExecutionError("Unsupported catalog call")
        return lookup(MCP_CATALOG.resource).model_dump()

    return server


async def call_tool[Result: (CatalogResult, FlightResult)](
    server: Server, spec: ToolSpec, result: type[Result],
) -> Result:
    async with asyncio.timeout(_TIMEOUT):
        async with create_connected_server_and_client_session(
            server, read_timeout_seconds=timedelta(seconds=_TIMEOUT),
        ) as client:
            response = await client.call_tool(spec.tool, {"resource": spec.resource})
            if response.isError or response.structuredContent is None:
                raise IntegrationExecutionError("MCP tool returned an error")
            return result.model_validate(response.structuredContent)


class McpCatalogGateway:
    def __init__(self, server_factory: Callable[[], Server] = catalog_server) -> None:
        self._server_factory = server_factory

    def execute(self, request: ActionRequest) -> CatalogResult:
        if (request.integration_type, request.action, request.resource) != (
            MCP_CATALOG.kind, MCP_CATALOG.action, MCP_CATALOG.resource,
        ):
            raise IntegrationExecutionError("Unsupported MCP action")
        try:
            return asyncio.run(call_tool(self._server_factory(), MCP_CATALOG, CatalogResult))
        except Exception:
            raise IntegrationExecutionError("MCP tool execution failed") from None


def flight_server() -> Server:
    server = Server(MCP_FLIGHT.integration)

    @server.list_tools()
    async def tools() -> list[types.Tool]:
        return [types.Tool(
            name=MCP_FLIGHT.tool,
            description="Simulate the fixed PROXI demo itinerary without a real reservation.",
            inputSchema={"type": "object", "properties": {"resource": {"const": MCP_FLIGHT.resource}},
                         "required": ["resource"], "additionalProperties": False},
            outputSchema=FlightResult.model_json_schema(),
        )]

    @server.call_tool()
    async def call(name: str, arguments: dict) -> dict:
        if name != MCP_FLIGHT.tool or arguments != {"resource": MCP_FLIGHT.resource}:
            raise IntegrationExecutionError("Unsupported flight call")
        return FlightResult(status="simulated", flight="PX 172", origin="KUL", destination="NRT",
                    fare_myr=1290).model_dump()

    return server


class McpFlightGateway:
    def execute(self, request: ActionRequest) -> FlightResult:
        if (request.integration_type, request.action, request.resource) != (
            MCP_FLIGHT.kind, MCP_FLIGHT.action, MCP_FLIGHT.resource,
        ):
            raise IntegrationExecutionError("Unsupported MCP flight action")
        try:
            return asyncio.run(call_tool(flight_server(), MCP_FLIGHT, FlightResult))
        except Exception:
            raise IntegrationExecutionError("MCP tool execution failed") from None
