import { memo } from 'react';
import { BaseEdge, getSmoothStepPath, type EdgeProps } from '@xyflow/react';
import type { GalaxyFlowEdge } from '../graph';

/**
 * Orthogonal edge with rounded corners. Static by default; a CSS-only flowing dash when the
 * target lane is in an iteration (disabled under prefers-reduced-motion). No JS animation.
 */
function FlowEdgeView({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, data }: EdgeProps<GalaxyFlowEdge>) {
  const [path] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
    offset: data?.offset ?? 18,
  });
  const tone = data?.active ? ' gx-edge--active' : data?.muted ? ' gx-edge--muted' : '';
  return (
    <>
      {/* Active edges are drawn last; the halo hides the static trunk under the moving dash. */}
      {data?.active ? <path d={path} className="gx-edge-halo" fill="none" /> : null}
      <BaseEdge path={path} markerEnd={markerEnd} className={`gx-edge${tone}`} interactionWidth={0} />
    </>
  );
}

export const FlowEdge = memo(FlowEdgeView);
