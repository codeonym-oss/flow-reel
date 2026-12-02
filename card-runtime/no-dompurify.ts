// Stands in for DOMPurify in the diagram check: Node has no DOM for it, and parsing sanitizes nothing.
export default { isSupported: false, addHook() {}, removeHook() {}, removeHooks() {}, sanitize: (text: string) => text };
