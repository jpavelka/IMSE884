export * from 'astro-math-book/components';
export { PolytopeViz2d } from './components/PolytopeViz2d';
export type { PolytopeViz2dProps } from './components/PolytopeViz2d';
export { PolytopeViz3d } from './components/PolytopeViz3d';
export type { PolytopeViz3dProps } from './components/PolytopeViz3d';

// Same Ref as the package's, but with `id` typed as the generated RegistryId
// union so the editor can suggest ids. Overrides the `export *` above.
import type { ComponentProps, FC } from 'react';
import { Ref as BaseRef } from 'astro-math-book/components';
export const Ref: FC<Omit<ComponentProps<typeof BaseRef>, 'id'> & { id: RegistryId }> = BaseRef;
