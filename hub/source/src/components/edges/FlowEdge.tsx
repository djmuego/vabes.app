import { memo } from 'react';
import { BaseEdge, getSmoothStepPath, type EdgeProps } from '@xyflow/react';
import type { GalaxyFlowEdge } from '../graph';

/**
 * Orthogonal edge with rounded corners. A short pulse is shown only when a real lane fact changes.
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
  const tone = `${data?.active ? ' gx-edge--active' : data?.muted ? ' gx-edge--muted' : ''}${data?.pulse ? ' gx-edge--pulse' : ''}`;
  return (
    <>
      {/* Active edges are drawn last; the halo hides the static trunk under the moving dash. */}
      {data?.active ? <path d={path} className="gx-edge-halo" fill="none" /> : null}
      <BaseEdge path={path} markerEnd={markerEnd} className={`gx-edge${tone}`} style={data?.site ? { strokeDasharray: '3 5', strokeWidth: 1.6 } : undefined} interactionWidth={0} />
    </>
  );
}

export const FlowEdge = memo(FlowEdgeView);
