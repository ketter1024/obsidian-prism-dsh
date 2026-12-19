const VISUAL_ACCENTS_ATTR = 'data-opd-visual-accents'
let styleEl = null

export function buildVisualAccentsCss(prefs, scheme) {
  const bubble = prefs?.userBubbleStyle || 'classic'
  const faceted = Boolean(prefs?.facetedCards)
  const duotone = Boolean(prefs?.duotoneIcons)
  const sidebarCompact = Boolean(prefs?.sidebarCompact)
  const composerCompact = Boolean(prefs?.composerCompact)
  if (bubble === 'classic' && !faceted && !duotone && !sidebarCompact && !composerCompact) return ''

  const isLight = scheme === 'light'
  const rules = []

  if (bubble === 'prism') {
    rules.push(
      '[data-conversation-region="chat"] [data-message-role="user"] {'
        + `background: linear-gradient(145deg, color-mix(in srgb, var(--dsw-alias-brand-primary) ${isLight ? '9%' : '14%'}, var(--dsw-specific-bubble, var(--dsw-alias-bg-layer-2))), var(--dsw-specific-bubble, var(--dsw-alias-bg-layer-2)));`
        + `border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) ${isLight ? '20%' : '26%'}, var(--dsw-alias-border-l2));`
        + `box-shadow: inset 0 1px 0 ${isLight ? 'rgba(255,255,255,.82)' : 'rgba(255,255,255,.12)'}, 0 4px 16px -8px ${isLight ? 'rgba(15,23,42,.12)' : 'rgba(0,0,0,.46)'};`
        + '}',
    )
  } else if (bubble === 'aura') {
    rules.push(
      '[data-conversation-region="chat"] [data-message-role="user"] {'
        + `background: color-mix(in srgb, var(--dsw-alias-brand-primary) ${isLight ? '6%' : '10%'}, var(--dsw-specific-bubble, var(--dsw-alias-bg-layer-2)));`
        + 'border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 34%, transparent);'
        + 'box-shadow: 0 0 18px -6px color-mix(in srgb, var(--dsw-alias-brand-primary) 42%, transparent);'
        + '}',
    )
  }

  if (faceted) {
    rules.push(
      '[data-conversation-region="chat"] pre {'
        + `border: 1px solid var(--dsw-alias-border-l2);`
        + `box-shadow: inset 0 1px 0 ${isLight ? 'rgba(255,255,255,.78)' : 'rgba(255,255,255,.07)'}, 0 8px 24px -12px ${isLight ? 'rgba(15,23,42,.10)' : 'rgba(0,0,0,.52)'};`
        + '}',
      '[data-conversation-region="chat"] blockquote {'
        + 'border-left: 2px solid var(--dsw-alias-brand-primary);'
        + 'background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, transparent);'
        + 'border-radius: 0 var(--dsw-radius-sm, 8px) var(--dsw-radius-sm, 8px) 0;'
        + 'padding: 6px 12px;'
        + '}',
    )
  }

  if (duotone) {
    rules.push(
      '[data-conversation-region="chat"] [data-status="success"], [data-conversation-region="chat"] [data-state="done"] {'
        + 'color: var(--dsw-alias-state-success-primary);'
        + 'filter: drop-shadow(0 0 4px color-mix(in srgb, var(--dsw-alias-state-success-primary) 26%, transparent));'
        + '}',
      '[data-conversation-region="chat"] [data-status="error"], [data-conversation-region="chat"] [data-state="error"] {'
        + 'color: var(--dsw-alias-state-error-primary);'
        + 'filter: drop-shadow(0 0 4px color-mix(in srgb, var(--dsw-alias-state-error-primary) 28%, transparent));'
        + '}',
    )
  }

  if (sidebarCompact) {
    rules.push(
      ':is([data-sidebar-list-area],[data-sidebar-scrollport]) [role="treeitem"] {'
        + 'min-height: 28px; padding-top: 3px; padding-bottom: 3px; font-size: 12.5px;'
        + '}',
    )
  }

  if (composerCompact) {
    rules.push(
      '[data-conversation-region="chat"] [data-composer-card] {'
        + 'padding-top: 8px; padding-bottom: 7px; gap: 6px;'
        + '}',
      '[data-conversation-region="chat"] [data-composer-card] textarea {'
        + 'min-height: 32px;'
        + '}',
    )
  }

  return rules.join('\n')
}

export function syncVisualAccents(prefs, scheme) {
  if (typeof document === 'undefined' || !document.head) return
  const css = buildVisualAccentsCss(prefs, scheme)
  if (!css) {
    if (styleEl) { styleEl.remove(); styleEl = null }
    document.head.querySelectorAll?.(`style[${VISUAL_ACCENTS_ATTR}]`)?.forEach?.(n => n.remove())
    return
  }
  if (!styleEl || !styleEl.isConnected) {
    styleEl = document.createElement('style')
    styleEl.setAttribute(VISUAL_ACCENTS_ATTR, '1')
    document.head.appendChild(styleEl)
  }
  if (styleEl.textContent !== css) styleEl.textContent = css
}

export function clearVisualAccents() {
  if (styleEl) { styleEl.remove(); styleEl = null }
  if (typeof document !== 'undefined' && document.head) {
    document.head.querySelectorAll?.(`style[${VISUAL_ACCENTS_ATTR}]`)?.forEach?.(n => n.remove())
  }
}
