// Entry of the Node 16 pi-ai bundle (`local-translate/pi-ai-node16.js`, made by gulp).
// cloud-ai.js loads it instead of the ESM packages when the host Node is older than pi-ai supports.
import * as anthropic from '@earendil-works/pi-ai/providers/anthropic'
import * as google from '@earendil-works/pi-ai/providers/google'
import * as openai from '@earendil-works/pi-ai/providers/openai'
import * as deepseek from '@earendil-works/pi-ai/providers/deepseek'
import * as openrouter from '@earendil-works/pi-ai/providers/openrouter'
import * as groq from '@earendil-works/pi-ai/providers/groq'
import * as xai from '@earendil-works/pi-ai/providers/xai'
import * as mistral from '@earendil-works/pi-ai/providers/mistral'
import * as minimax from '@earendil-works/pi-ai/providers/minimax'
import { registerLazyOAuthFlows } from '@earendil-works/pi-ai/lazy-oauth'

export * as piAi from '@earendil-works/pi-ai'
export * as lazyOpenAI from '@earendil-works/pi-ai/api/openai-completions.lazy'
export { fetch } from './polyfills.mjs'

// pi-ai finds its sign-in flows next to its own files; inside one bundle they must be registered.
registerLazyOAuthFlows()
export const providers = { anthropic, google, openai, deepseek, openrouter, groq, xai, mistral, minimax }
