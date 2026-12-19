export const SESSION_MANAGER_CSS = `
:is(.opd-session-menu-item, .opd-session-dialog, .opd-session-page, .opd-session-note, .opd-session-badge) {
  --opd-session-danger: color-mix(in srgb, var(--dsw-alias-state-error-primary) 72%, var(--dsw-alias-label-primary));
  --opd-session-warning: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 50%, var(--dsw-alias-label-primary));
}
.opd-session-menu-item,
.opd-session-button {
  border-radius: var(--dsw-radius-md);
  corner-shape: var(--dsw-corner-shape, squircle);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.opd-session-menu-item {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  min-height: 34px;
  padding: 6px 8px;
  border: 0;
  background: transparent;
  color: var(--opd-session-danger);
  text-align: start;
}
.opd-session-menu-item:hover,
.opd-session-menu-item:focus-visible {
  background: color-mix(in srgb, var(--opd-session-danger) 9%, transparent);
}
.opd-session-menu-item:focus-visible,
.opd-session-button:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 1px;
}
.opd-session-menu-item svg,
.opd-session-badge {
  flex: none;
}
.opd-session-badge {
  display: inline-flex;
  align-items: center;
  color: var(--opd-session-warning);
}
.opd-session-note {
  color: var(--opd-session-warning);
  font-size: 12px;
  line-height: 18px;
}
.opd-session-dialog {
  width: min(400px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-panel);
  corner-shape: var(--dsw-corner-shape, squircle);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  box-shadow: var(--dsw-elevation-prominent);
}
.opd-session-dialog::backdrop {
  background: var(--dsw-alias-bg-mask-1);
  backdrop-filter: var(--dsw-mask-blur, none);
}
.opd-session-dialog-content {
  display: grid;
  gap: 12px;
  padding: 22px;
  overflow-wrap: anywhere;
}
.opd-session-dialog h2, .opd-session-page h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 24px;
}
.opd-session-dialog p, .opd-session-page p {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
}
.opd-session-dialog-actions,
.opd-session-row-actions {
  display: flex;
  flex: none;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.opd-session-dialog-actions {
  justify-content: flex-end;
  margin-top: 6px;
}
.opd-session-button {
  min-height: 32px;
  padding: 4px 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
}
.opd-session-button:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, var(--dsw-alias-bg-layer-1));
}
.opd-session-button:disabled {
  cursor: default;
  opacity: 0.62;
}
.opd-session-button-danger,
.opd-session-button-danger:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--opd-session-danger) 38%, var(--dsw-alias-border-l2));
  background: color-mix(in srgb, var(--opd-session-danger) 10%, var(--dsw-alias-bg-layer-2));
  color: var(--opd-session-danger);
}
.opd-session-button-danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--opd-session-danger) 15%, var(--dsw-alias-bg-layer-2));
}
.opd-session-page {
  display: grid;
  gap: 12px;
  max-width: 760px;
  color: var(--dsw-alias-label-primary);
}
.opd-session-page p,
.opd-session-meta {
  color: var(--dsw-alias-label-secondary);
}
.opd-session-error,
.opd-session-page p.opd-session-error,
.opd-session-confirm {
  color: var(--opd-session-danger);
}
.opd-session-list {
  list-style: none;
  margin: 0;
  padding: 0;
  background: var(--dsw-alias-bg-layer-2);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-panel);
  corner-shape: var(--dsw-corner-shape, squircle);
}
.opd-session-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  padding: 11px 14px;
}
.opd-session-row + .opd-session-row {
  border-top: 1px solid var(--dsw-alias-border-l2);
}
.opd-session-row-main {
  display: grid;
  flex: 1 1 170px;
  min-width: 0;
  gap: 2px;
  justify-items: start;
}
.opd-session-title,
.opd-session-meta {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.opd-session-title { font-size: 14px; line-height: 22px; }
.opd-session-meta,
.opd-session-pending,
.opd-session-confirm { font-size: 12px; line-height: 18px; }
.opd-session-pending {
  margin-top: 2px;
  padding: 2px 7px;
  border-radius: var(--dsw-radius-sm);
  corner-shape: var(--dsw-corner-shape, squircle);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 13%, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-primary);
}
`
