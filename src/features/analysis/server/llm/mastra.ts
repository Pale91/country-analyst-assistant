import "server-only"
import { Mastra } from "@mastra/core"
import { Agent } from "@mastra/core/agent"
import { AzureOpenAIGateway, type MastraModelGatewayInterface } from "@mastra/core/llm"
import { env } from "@/lib/env"

const AZURE_PREFIX = "azure-openai/"

const recommendationsAgent = new Agent({
  id: "recommendations",
  name: "Recommendations",
  // Per-request instructions are passed to `stream`, since they include the briefing.
  instructions: "",
  model: env.MODEL,
})

// Mastra only resolves `azure-openai/<deployment>` ids through a registered gateway.
// The cast works around Mastra's types clashing with Next's stricter `ProcessEnv`; the class implements the interface.
const gateways: Record<string, MastraModelGatewayInterface> | undefined = env.MODEL.startsWith(
  AZURE_PREFIX,
)
  ? {
      "azure-openai": new AzureOpenAIGateway({
        resourceName: env.AZURE_RESOURCE_NAME!,
        apiKey: env.AZURE_API_KEY!,
        deployments: [env.MODEL.slice(AZURE_PREFIX.length)],
      }) as unknown as MastraModelGatewayInterface,
    }
  : undefined

export const mastra = new Mastra({ agents: { recommendationsAgent }, gateways })
