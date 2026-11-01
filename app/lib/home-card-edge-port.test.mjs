import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cardEdgePort,
  endpointSeparationPx,
  svgPortToClient,
} from './home-card-edge-port.mjs';

test('cardEdgePort picks the facing card edge toward the source', () => {
  const card = { left: 200, top: 100, width: 120, height: 48 };
  assert.deepEqual(cardEdgePort(card, { x: 80, y: 120 }), { x: 200, y: 124 });
  assert.deepEqual(cardEdgePort(card, { x: 400, y: 130 }), { x: 320, y: 124 });
});

test('svgPortToClient converts viewBox port coordinates to client space', () => {
  const client = svgPortToClient(
    { left: 50, top: 20, width: 920, height: 542 },
    { width: 1000, height: 590 },
    { cx: 865, cy: 290 },
  );
  assert.ok(client);
  assert.ok(Math.abs(client.x - (50 + (865 / 1000) * 920)) < 0.01);
  assert.ok(Math.abs(client.y - (20 + (290 / 590) * 542)) < 0.05);
});

test('svg card port at edge coordinates maps within 2px of cardEdgePort', () => {
  const svgRect = { left: 40, top: 64, width: 920, height: 542 };
  const viewBox = { width: 1000, height: 590 };
  const card = { left: 412, top: 188, width: 156, height: 52 };
  const toward = { x: 500, y: 245 };
  const edge = cardEdgePort(card, toward);
  assert.ok(edge);
  const portViewX = ((edge.x - svgRect.left) / svgRect.width) * viewBox.width;
  const portViewY = ((edge.y - svgRect.top) / svgRect.height) * viewBox.height;
  const port = svgPortToClient(svgRect, viewBox, { cx: portViewX, cy: portViewY });
  assert.ok(port);
  assert.ok(endpointSeparationPx(edge, port) <= 2, 'SVG port at edge viewBox coords should match card edge anchor');
});

test('deliberate mutation: inward facing must not be accepted as edge port', () => {
  const card = { left: 100, top: 50, width: 80, height: 40 };
  const correct = cardEdgePort(card, { x: 10, y: 70 });
  const broken = { x: card.left + card.width / 2, y: card.top + card.height / 2 };
  assert.notDeepEqual(correct, broken);
});
