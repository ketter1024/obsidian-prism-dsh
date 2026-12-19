import { registerSessionManager } from './host/session-manager.js'
import { registerTranslateService } from './host/translate-service.js'
import { registerWallpaperService } from './host/wallpaper-service.js'

export function apply(ctx) {
  // Optional host services register independently so profiles without session persistence still get optical features.
  ctx.inject(['connection'], connectionCtx => {
    registerTranslateService(connectionCtx)
    registerWallpaperService(connectionCtx)
  })
  ctx.inject(['connection', 'sessionPersistence', 'workspaceRegistry'], registerSessionManager)
}
