require('@testing-library/jest-dom')

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperties(HTMLElement.prototype, {
  offsetWidth: { configurable: true, value: 640 },
  offsetHeight: { configurable: true, value: 200 },
})
