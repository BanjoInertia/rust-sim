import { defineConfig, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import wasmPlugin from 'vite-plugin-wasm'
import topLevelAwaitPlugin from 'vite-plugin-top-level-await'

const wasm = wasmPlugin as unknown as () => PluginOption
const topLevelAwait = topLevelAwaitPlugin as unknown as () => PluginOption

export default defineConfig({
  plugins: [react(), wasm(), topLevelAwait()],
})
