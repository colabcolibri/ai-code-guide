/**
 * Reference skeleton for a production HTTP MCP server core.
 * Project-agnostic: adapt DbClient, auth, and domain services to your stack.
 */
import { z } from 'zod'

// ---------------------------------------------------------------------------
// 1. Core Types & Declarative Tool Builder
// ---------------------------------------------------------------------------

export type McpDomain = 'orders' | 'customers' | 'documents'
export type McpAction = 'read' | 'upsert' | 'delete'
export type McpRisk = 'low' | 'medium' | 'high'
export type PlatformRole = 'admin' | 'manager' | 'member'

export type DbClient = unknown // Replace with your RLS-scoped DB client type

export type McpPrincipal = {
  userId: string
  clientId: string
  clientOrigin: string | null // Derived from OAuth redirect URI: 'claude' | 'chatgpt' | 'cursor' | 'local'
  role: PlatformRole
  capabilities: ReadonlySet<string>
  dbAccessToken: string
}

export type McpToolContext = {
  principal: McpPrincipal
  dryRun: boolean
  db: () => DbClient
}

export type McpAuditInfo = {
  resourceType?: string
  resourceId?: string
  metadata?: Record<string, unknown>
}

export type McpTool<TInput = unknown, TOutput = unknown> = {
  name: string
  title: string
  description: string
  domain: McpDomain
  action: McpAction
  risk: McpRisk
  capability?: string
  supportsDryRun?: boolean
  input: z.ZodType<TInput>
  handler: (ctx: McpToolContext, input: TInput) => Promise<TOutput>
  audit?: (input: TInput, output: TOutput) => McpAuditInfo
}

export function defineTool<TInput, TOutput>(
  tool: McpTool<TInput, TOutput>
): McpTool<TInput, TOutput> {
  return tool
}

// ---------------------------------------------------------------------------
// 2. JSON Schema Generator (Auto-Injects dry_run & confirm)
// ---------------------------------------------------------------------------

export function buildInputSchema(tool: McpTool): Record<string, unknown> {
  const base = z.toJSONSchema(tool.input, { io: 'input' }) as Record<string, unknown>
  delete base.$schema

  const properties = { ...((base.properties as Record<string, unknown>) ?? {}) }

  if (tool.supportsDryRun) {
    properties.dry_run = {
      type: 'boolean',
      description: 'Simulate and return what would be written without persisting changes.',
    }
  }
  if (tool.risk === 'high') {
    properties.confirm = {
      type: 'boolean',
      description: 'Required (true) for high-impact actions. Run dry_run=true first.',
    }
  }

  return { type: 'object', ...base, properties }
}

// ---------------------------------------------------------------------------
// 3. Pure Deny-by-Default Policy Engine
// ---------------------------------------------------------------------------

export type PolicyConfig = {
  enabled: boolean
  disabledTools: ReadonlySet<string>
  byRole: Partial<Record<PlatformRole, Partial<Record<McpDomain, readonly McpAction[]>>>>
  byOrigin: Record<string, Partial<Record<McpDomain | '*', readonly McpAction[]>>>
}

export const EMPTY_POLICY: PolicyConfig = {
  enabled: false,
  disabledTools: new Set(),
  byRole: {},
  byOrigin: {},
}

export type DenyReason =
  | 'mcp_disabled'
  | 'tool_disabled'
  | 'role_denied'
  | 'client_origin_capped'
  | 'missing_capability'

export type AccessDecision = { allowed: true } | { allowed: false; reason: DenyReason }

type ToolRef = Pick<McpTool, 'name' | 'domain' | 'action' | 'capability'>

export function decideAccess(
  tool: ToolRef,
  principal: McpPrincipal,
  config: PolicyConfig
): AccessDecision {
  if (!config.enabled) return { allowed: false, reason: 'mcp_disabled' }
  if (config.disabledTools.has(tool.name)) {
    return { allowed: false, reason: 'tool_disabled' }
  }

  const roleActions = config.byRole[principal.role]?.[tool.domain]
  if (!roleActions?.includes(tool.action)) {
    return { allowed: false, reason: 'role_denied' }
  }

  const originRules = principal.clientOrigin ? config.byOrigin[principal.clientOrigin] : null
  if (originRules) {
    const ceiling = originRules[tool.domain] ?? originRules['*']
    if (ceiling && !ceiling.includes(tool.action)) {
      return { allowed: false, reason: 'client_origin_capped' }
    }
  }

  if (tool.capability && !principal.capabilities.has(tool.capability)) {
    return { allowed: false, reason: 'missing_capability' }
  }

  return { allowed: true }
}

export function filterAllowed<T extends ToolRef>(
  tools: readonly T[],
  principal: McpPrincipal,
  config: PolicyConfig
): T[] {
  return tools.filter((t) => decideAccess(t, principal, config).allowed)
}

// ---------------------------------------------------------------------------
// 4. Single Execution Pipeline (authorize -> guard -> validate -> execute -> audit)
// ---------------------------------------------------------------------------

export type ToolResult = {
  content: { type: 'text'; text: string }[]
  isError?: boolean
}

export type ExecuteDeps = {
  loadPolicy: () => Promise<PolicyConfig>
  audit: (entry: {
    principal: McpPrincipal
    tool: McpTool
    outcome: 'allowed' | 'denied' | 'error' | 'simulated'
    reason?: string
    resource?: McpAuditInfo
  }) => Promise<void>
  createDb: (principal: McpPrincipal) => DbClient
  mapError: (error: unknown) => string
}

function splitControlFields(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { args: raw, dryRun: false, confirm: false }
  }
  const { dry_run, confirm, ...args } = raw as Record<string, unknown>
  return { args, dryRun: dry_run === true, confirm: confirm === true }
}

const textResult = (text: string, isError = false): ToolResult => ({
  content: [{ type: 'text', text }],
  ...(isError ? { isError: true } : {}),
})

export async function executeTool(
  tool: McpTool,
  rawArgs: unknown,
  principal: McpPrincipal,
  deps: ExecuteDeps
): Promise<ToolResult> {
  const decision = decideAccess(tool, principal, await deps.loadPolicy())
  if (!decision.allowed) {
    await deps.audit({ principal, tool, outcome: 'denied', reason: decision.reason })
    return textResult(`Access denied: ${decision.reason}`, true)
  }

  const { args, dryRun, confirm } = splitControlFields(rawArgs)

  if (dryRun && !tool.supportsDryRun) {
    return textResult('This tool does not support dry_run.', true)
  }
  if (tool.risk === 'high' && !dryRun && !confirm) {
    return textResult(
      'High-impact action: pass confirm=true to execute, or dry_run=true to preview.',
      true
    )
  }

  let db: DbClient | null = null
  const ctx: McpToolContext = {
    principal,
    dryRun,
    db: () => (db ??= deps.createDb(principal)),
  }

  try {
    const input = tool.input.parse(args)
    const output = await tool.handler(ctx, input)
    await deps.audit({
      principal,
      tool,
      outcome: dryRun ? 'simulated' : 'allowed',
      resource: tool.audit?.(input, output),
    })
    return textResult(JSON.stringify(output))
  } catch (error) {
    await deps.audit({
      principal,
      tool,
      outcome: 'error',
      reason: error instanceof Error ? error.name : 'unknown_error',
    })
    return textResult(deps.mapError(error), true)
  }
}

// ---------------------------------------------------------------------------
// 5. Registry + Tool-Agnostic JSON-RPC Dispatcher
// ---------------------------------------------------------------------------

export function createRegistry(tools: readonly McpTool[]) {
  const byName = new Map<string, McpTool>()
  for (const tool of tools) {
    if (byName.has(tool.name)) {
      throw new Error(`Duplicate MCP tool name: ${tool.name}`)
    }
    byName.set(tool.name, tool)
  }
  return {
    all: () => tools,
    get: (name: string) => byName.get(name),
  }
}

export type JsonRpcRequest = {
  jsonrpc: '2.0'
  id?: string | number | null
  method: string
  params?: unknown
}

export function createDispatcher(config: {
  registry: ReturnType<typeof createRegistry>
  instructions: string
  deps: ExecuteDeps
  serverName?: string
  version?: string
}) {
  return async function dispatch(req: JsonRpcRequest, principal: McpPrincipal) {
    const id = req.id ?? null

    if (req.method === 'initialize') {
      return {
        jsonrpc: '2.0' as const,
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: {
            name: config.serverName ?? 'app-mcp-server',
            version: config.version ?? '2.0.0',
          },
          instructions: config.instructions,
        },
      }
    }

    if (req.method === 'ping' || req.method === 'notifications/initialized') {
      return { jsonrpc: '2.0' as const, id, result: {} }
    }

    if (req.method === 'tools/list') {
      const policy = await config.deps.loadPolicy()
      const visible = filterAllowed(config.registry.all(), principal, policy)
      return {
        jsonrpc: '2.0' as const,
        id,
        result: {
          tools: visible.map((tool) => ({
            name: tool.name,
            title: tool.title,
            description: tool.description,
            inputSchema: buildInputSchema(tool),
            annotations: {
              readOnlyHint: tool.action === 'read',
              destructiveHint: tool.action === 'delete',
              idempotentHint: tool.action === 'read',
            },
          })),
        },
      }
    }

    if (req.method === 'tools/call') {
      const params = req.params as { name?: unknown; arguments?: unknown } | undefined
      if (!params || typeof params.name !== 'string') {
        return { jsonrpc: '2.0' as const, id, error: { code: -32602, message: 'Invalid params' } }
      }
      const tool = config.registry.get(params.name)
      if (!tool) {
        return { jsonrpc: '2.0' as const, id, error: { code: -32601, message: 'Unknown tool' } }
      }
      const result = await executeTool(tool, params.arguments, principal, config.deps)
      return { jsonrpc: '2.0' as const, id, result }
    }

    return { jsonrpc: '2.0' as const, id, error: { code: -32601, message: 'Unknown method' } }
  }
}
