declare const __VERSION__: string
interface Window {
  RokadaNative?: {
    share(data: string): void
    pulse(): void
    close(): void
  }
  rokadaBack?: () => void
  rokadaSuspend?: () => void
}
