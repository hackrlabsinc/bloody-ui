// Mirrors the accessibility tree of Blood's `ui` as invisible elements, for screen readers.

const ROLES = ['group', 'grid', 'group', 'list', 'listitem', 'heading', null, 'button', 'textbox', 'switch', 'dialog', 'group', 'radio', 'img']
const HEADING = 5
const SWITCH = 9
const RADIO = 12
const NODE_BYTES = 64

const CHECKED = 1
const EXPANDED = 2
const SELECTED = 4
const DISABLED = 8
const SELECTABLE = 16
const READ_ONLY = 32

// The elements follow this long after the drawing stops changing, so that scrolling stays cheap.
const DELAY_MS = 150

export class Accessibility {
  /**
   * `act` gets the id of a node that a screen reader presses or focuses. `fallback` takes the focus of
   * an element that goes away.
   */
  constructor(root, fallback, act) {
    this.root = root
    this.fallback = fallback
    this.isMoving = false
    this.act = act
    this.nodes = new Map()
    this.changed = new Set()
    this.decoder = new TextDecoder()
    this.focused = 0n
  }

  update(memory, pointer, count, removed, removedCount, text) {
    const view = new DataView(memory.bytes.buffer)
    const read = (at, length) => (length ? this.decoder.decode(memory.bytes.subarray(text + at, text + at + length)) : '')
    this.keepFocus(() => {
      for (let i = 0; i < removedCount; i++) {
        const id = view.getBigUint64(removed + i * 8, true)
        this.nodes.get(id)?.element?.remove()
        this.nodes.delete(id)
        this.changed.delete(id)
      }
    })
    for (let i = 0; i < count; i++) {
      const at = pointer + i * NODE_BYTES
      const id = view.getBigUint64(at, true)
      const number = (offset) => view.getUint32(at + offset, true)
      const box = [16, 20, 24, 28].map((offset) => view.getFloat32(at + offset, true))
      const element = this.nodes.get(id)?.element
      this.nodes.set(id, {
        element,
        parent: view.getBigUint64(at + 8, true),
        box,
        label: read(number(32), number(36)),
        value: read(number(40), number(44)),
        position: number(48),
        total: number(52),
        role: view.getUint8(at + 56),
        flags: view.getUint8(at + 57),
      })
      this.changed.add(id)
    }
    if (this.changed.size === 0) return
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.flush(), DELAY_MS)
  }

  /** The element of the focused node. */
  focusedElement() {
    if (this.changed.has(this.focused)) this.flush()
    return this.nodes.get(this.focused)?.element
  }

  /** Runs `change`, and gives the focus back if that moved or removed the element with it. */
  keepFocus(change) {
    const focused = document.activeElement
    this.isMoving = true
    change()
    if (this.fallback.contains(focused) || !focused.isConnected) {
      if (document.activeElement !== focused) (focused.isConnected ? focused : this.fallback).focus({ preventScroll: true, focusVisible: false })
    }
    this.isMoving = false
  }

  flush() {
    clearTimeout(this.timer)
    this.keepFocus(() => this.arrange())
  }

  arrange() {
    const moved = new Set()
    for (const id of this.changed) {
      const node = this.nodes.get(id)
      if (!node) continue
      node.element ??= this.make(id, node)
      this.write(node)
    }
    for (const id of this.changed) {
      const node = this.nodes.get(id)
      if (!node) continue
      const parent = this.nodes.get(node.parent)?.element ?? this.root
      if (parent === node.element || node.element.contains(parent)) continue
      if (node.element.parentNode !== parent) parent.append(node.element)
      moved.add(parent)
    }
    this.changed.clear()
    // A node arrives without its place among the others, so read them from top to bottom.
    for (const parent of moved) {
      const children = [...parent.children].filter((child) => child.bloodBox)
      const sorted = children.toSorted((a, b) => a.bloodBox[1] - b.bloodBox[1] || a.bloodBox[0] - b.bloodBox[0])
      if (sorted.some((child, i) => child !== children[i])) parent.append(...sorted)
    }
  }

  make(id, node) {
    const element = document.createElement(node.role === 6 ? 'span' : 'div')
    if (ROLES[node.role]) element.setAttribute('role', ROLES[node.role])
    if (node.role === HEADING) element.setAttribute('aria-level', '2')
    element.tabIndex = -1
    element.addEventListener('click', (event) => {
      event.stopPropagation()
      this.act(id, true)
    })
    element.addEventListener('focus', () => {
      if (id !== this.focused && !this.isMoving) this.act(id, false)
    })
    return element
  }

  write({ element, box, label, value, position, total, role, flags }) {
    element.bloodBox = box
    if (role === 6) element.textContent = label
    else if (label) element.ariaLabel = label
    const set = (name, is) => (is === null ? element.removeAttribute(name) : element.setAttribute(name, String(is)))
    set('aria-valuetext', value || null)
    set('aria-checked', role === SWITCH || role === RADIO ? (flags & (CHECKED | SELECTED)) !== 0 : null)
    set('aria-pressed', role === 7 && flags & SELECTABLE ? (flags & SELECTED) !== 0 : null)
    set('aria-expanded', flags & EXPANDED ? true : null)
    set('aria-disabled', flags & DISABLED ? true : null)
    set('aria-readonly', flags & READ_ONLY ? true : null)
    set('aria-posinset', total > 0 ? position : null)
    set('aria-setsize', total > 0 ? total : null)
  }
}
