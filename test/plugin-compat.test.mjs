import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')

test('sibling plugin compatibility: slot IDs, Better Sidebar sidechat guard, cost-meter qstrip priority, and z-index layering', () => {
  const clientCode = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8')
  const vialCode = fs.readFileSync(path.join(ROOT, 'src/model/vial.js'), 'utf8')
  const dockCode = fs.readFileSync(path.join(ROOT, 'src/ui/prism-dock.js'), 'utf8')
  const petCode = fs.readFileSync(path.join(ROOT, 'src/mascot/pet-stage.js'), 'utf8')
  const snowCode = fs.readFileSync(path.join(ROOT, 'src/optical/holiday-snow.js'), 'utf8')

  // 1. No slot ID collisions with dsh-better-sidebar, dsh-cost-meter, dsh-computer-use-win, dshmarket
  const siblingIds = [
    'dsh-better-sidebar:sidechat-menu',
    'cost-meter',
    'cost-meter-corner',
    'cost-meter-qstrip',
    'cost-meter-display-onboarding',
    'wincu-session-tools',
    'computer-use',
  ]
  for (const id of siblingIds) {
    assert.equal(
      clientCode.includes(`id: "${id}"`) || clientCode.includes(`id: '${id}'`),
      false,
      `obsidian-prism-dsh must not collide with sibling slot id "${id}"`,
    )
  }

  // 2. dsh-cost-meter qstrip compatibility: explicit selector priority instead of comma-list document order
  assert.equal(
    vialCode.includes("card.querySelector('[data-slot=\"conversation.input.right\"]') ||"),
    true,
    'vial.js must query conversation.input.right/model before generic button to avoid dsh-cost-meter qstrip hijack',
  )
  assert.equal(
    vialCode.includes('dockTextLen') && vialCode.includes('rowCtrlCount'),
    true,
    'vial.js quickSig must track async dock text (dsh-cost-meter) and toolbar control count (dsh-computer-use-win / dsh-better-sidebar)',
  )

  // 3. dsh-better-sidebar embedded Sidechat guard across vial, pet-stage, and holiday-snow
  for (const [name, src] of [['vial.js', vialCode], ['pet-stage.js', petCode], ['holiday-snow.js', snowCode]]) {
    assert.equal(
      src.includes('data-better-sidechat-phase'),
      true,
      `${name} must guard against dsh-better-sidebar embedded Sidechat`,
    )
  }

  // 4. sidebar.footer.action flex-shrink protection alongside dsh-cost-meter
  assert.match(
    dockCode,
    /\.opd-dock-nav-btn\s*\{[^}]*flex:\s*0 0 auto;[^}]*min-width:\s*28px;/s,
    '.opd-dock-nav-btn must resist flex-shrinking when dsh-cost-meter occupies sidebar.footer.action',
  )

  // 5. Prism Dock z-index layers cleanly above Better Sidebar (2147483001), Computer Use (2147483000), and dshmarket (10000)
  const dockZ = Number((dockCode.match(/\.opd-dock-shell\s*\{[^}]*z-index:\s*(\d+)/s) || [])[1] || 0)
  assert.ok(dockZ > 2147483001, `Prism Dock z-index (${dockZ}) must exceed sibling high-z overlays (2147483001)`)
})
