/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** shared OpenRouter key, injected by the deploy workflow from a GitHub secret */
  readonly VITE_OPENROUTER_KEY?: string
}
