import type { BuilderNode, ComponentDefinition, IdFactory } from './types';

export class ComponentRegistry {
  private defs = new Map<string, ComponentDefinition>();

  constructor(definitions: ComponentDefinition[] = []) {
    definitions.forEach((d) => this.register(d));
  }

  register(def: ComponentDefinition): void {
    this.defs.set(def.type, def);
  }

  get(type: string): ComponentDefinition | undefined {
    return this.defs.get(type);
  }

  has(type: string): boolean {
    return this.defs.has(type);
  }

  list(): ComponentDefinition[] {
    return [...this.defs.values()];
  }

  /** Can `childType` be dropped into `parentType`? */
  canNest(parentType: string, childType: string): boolean {
    const parent = this.defs.get(parentType);
    const child = this.defs.get(childType);
    if (!parent || !child || !parent.canHaveChildren) return false;
    if (parent.allowedChildren && !parent.allowedChildren.includes(childType)) return false;
    if (child.allowedParents && !child.allowedParents.includes(parentType)) return false;
    return true;
  }

  /** Build a fresh node (with its default children) for the palette / drop. */
  create(type: string, newId: IdFactory): BuilderNode {
    const def = this.defs.get(type);
    if (!def) throw new Error(`Unknown component type: ${type}`);
    return {
      id: newId(),
      type,
      props: structuredClone(def.defaultProps),
      style: structuredClone(def.defaultStyle),
      children: def.createChildren ? def.createChildren(newId) : [],
    };
  }
}
