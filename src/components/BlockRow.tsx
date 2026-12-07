import { fmtTime } from '../lib/time';
import type { PlanBlock } from '../lib/types';

const LABEL: Record<PlanBlock['kind'], string> = {
  focus: 'Focus',
  break: 'Break',
  movement: 'Move',
  winddown: 'Wind down',
};

export function BlockRow({ block }: { block: PlanBlock }) {
  return (
    <li className={`block kind-${block.kind}`}>
      <span className="time">{fmtTime(block.start)}–{fmtTime(block.end)}</span>
      <span className="tag">{LABEL[block.kind]}</span>
      <span className="title">{block.title}</span>
    </li>
  );
}
