'use client';

import { useFormatter, useLocale } from 'next-intl';
import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { formaterPrix } from '@/lib/format';

interface Point {
  date: string;
  prixUsd: string;
}

/** Chargé à part : la bibliothèque de graphiques ne sert qu'ici. */
export default function GraphiqueCours({ points, enBaisse }: { points: Point[]; enBaisse: boolean }) {
  const id = useId();
  const couleur = enBaisse ? 'var(--ce-danger)' : 'var(--ce-success)';
  // Les nombres flottants ne servent qu'à placer les points.
  const donnees = points.map((point) => ({ ...point, y: Number(point.prixUsd) }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={donnees} margin={{ top: 28, right: 2, bottom: 0, left: 2 }} accessibilityLayer={false}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={couleur} stopOpacity={0.28} />
            <stop offset="1" stopColor={couleur} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--ce-divider)" strokeDasharray="4 4" />
        <YAxis hide domain={['dataMin', 'dataMax']} />
        <Tooltip
          content={<Bulle />}
          position={{ y: 0 }}
          cursor={{ stroke: 'var(--ce-text-3)', strokeDasharray: '3 3' }}
          isAnimationActive={false}
        />
        <Area
          type="linear"
          dataKey="y"
          stroke={couleur}
          strokeWidth={2}
          fill={`url(#${id})`}
          activeDot={{ r: 5, stroke: 'var(--ce-surface)', strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function Bulle({ payload }: { payload?: readonly { payload?: Point }[] }) {
  const langue = useLocale();
  const format = useFormatter();
  const point = payload?.[0]?.payload;
  if (!point) return null;
  const date = format.dateTime(new Date(point.date), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <p className="rounded-sm bg-surface-3 px-3 py-1.5 text-caption font-bold whitespace-nowrap">
      {formaterPrix(point.prixUsd, '$', langue)} · {date}
    </p>
  );
}
