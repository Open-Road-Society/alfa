import React, { useState } from 'react';
import { View, StyleSheet, type LayoutChangeEvent } from 'react-native';
import { COLOR_WHITE, usePalette } from 'gandini';
import { withAlpha } from '../../theme/colors';
import Svg, { Circle, ClipPath, Defs, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { Text } from '../../theme/Text';
import { shortPrice } from './PriceMeter';
import { HIT, MISS, formatPrice } from './game';

/**
 * How close an auction guess came, as a target: the price at the centre,
 * rings for how far off — within 5% (the bullseye), 15%, 30%, 60%, and past
 * that — and your guess as a dot, left of centre if you guessed under, right
 * if over. The rings are evenly spaced on screen, not to scale: a true scale
 * would shrink the bullseye to a speck. Within a ring, the dot sits as far
 * out as you were through that band.
 */

/** The bands' outer edges, in percent off the price; past the last, the outer ring's edge. */
const BANDS = [5, 15, 30, 60, 100];
/** Each band's outer edge as a share of the target's radius. */
const RADII = [0.2, 0.42, 0.62, 0.81, 1];
/** Bullseye outward: near black at the centre, lightening to grey at the edge — the rings you didn't land in. */
// The bullseye is always green (HEAT[0]).
const GREYS = ['#0C0C0C', '#121212', '#191919', '#212121', '#2A2A2A'];
/** The light theme's rings: darkest at the centre too, paling to the card at the edge. */
const GREYS_LIGHT = ['#BDB8B0', '#C9C5BE', '#D4D0C9', '#DEDAD4', '#E8E5E0'];
/**
 * Your guess's dot, by how far off it is: green in the bullseye, then
 * through yellow and orange to red past 60%. (The rings stay grey; only the
 * bullseye is always green.)
 */
export const HEAT = [HIT, '#C2D36B', '#E8C547', '#F0954A', MISS];

/** Which ring `pct` (percent off) lands in, 0 (the bullseye) to 4. */
export const bandOf = (pct: number) => {
  const i = BANDS.findIndex((b) => pct <= b);
  return i === -1 ? BANDS.length - 1 : i;
};

/** The strip's height, and the dot riding in it. */
const STRIP_H = 44;
const DOT = 12;
/** Room under the strip for the percentages and the price's pill. */
const AXIS_H = 34;
/** The space between the strip and the price's pill (the centre line runs through it). */
const PRICE_GAP = 8;
const PRICE_PILL_H = 20;
const STRIP_RADIUS = 10;

/** Where along one side `pct` (percent off) lands, 0 (centre) to 1 (edge). */
function radiusFor(pct: number): number {
  let lo = 0;
  let rLo = 0;
  for (let i = 0; i < BANDS.length; i += 1) {
    if (pct <= BANDS[i]) return rLo + ((pct - lo) / (BANDS[i] - lo)) * (RADII[i] - rLo);
    lo = BANDS[i];
    rLo = RADII[i];
  }
  return 1;
}

/**
 * The target in cross-section: a thick strip through its middle — the green
 * bullseye at the centre, the bands mirrored out to either side, under to
 * the left and over to the right — with each band's limit marked on the axis
 * under it, both sides, and your guess as a dot riding in the strip,
 * coloured by how far off it was.
 */
export default function Bullseye({ guess, price, sold = true, bleed = 0 }: {
  guess: number;
  price: number;
  sold?: boolean;
  /** How far the strip reaches past this view's sides — the card's padding, so it runs edge to edge (square-ended). */
  bleed?: number;
}) {
  const p = usePalette();
  const greys = p.name === 'light' ? GREYS_LIGHT : GREYS;
  const [inner, setInner] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setInner(e.nativeEvent.layout.width);

  const width = inner > 0 ? inner + bleed * 2 : 0;
  const radius = bleed ? 0 : STRIP_RADIUS;
  const c = width / 2;
  const R = c;
  const mid = STRIP_H / 2;
  const pct = price > 0 ? (Math.abs(guess - price) / price) * 100 : 0;
  const under = guess < price;
  const landed = bandOf(pct);
  const dotR = radiusFor(pct) * (R - DOT - 2);
  const dotX = c + (under ? -dotR : dotR);
  const priceText = formatPrice(price);
  // Wide enough for the figures at 11.5 — tabular digits run about 0.62em.
  const priceW = priceText.length * 11.5 * 0.62 + 18;
  const word = pct < 0.5 ? 'Right on the price'
    : `${Math.round(pct)}% ${under ? 'under' : 'over'}`;

  return (
    <View
      onLayout={onLayout}
      style={styles.wrap}
      accessible
      accessibilityLabel={`Your guess ${shortPrice(guess)}, ${word}. It ${sold ? 'sold for' : 'was bid to'} ${shortPrice(price)}.`}
    >
      {width > 0 ? (
        <Svg width={width} height={STRIP_H + AXIS_H} style={bleed ? { marginHorizontal: -bleed } : undefined}>
          <Defs>
            <ClipPath id="strip">
              <Rect x={0} y={0} width={width} height={STRIP_H} rx={radius} ry={radius} />
            </ClipPath>
          </Defs>
          {/* Outermost first, each band a slice of its ring: centre out, to either side. */}
          <G clipPath="url(#strip)">
            {RADII.map((_, i) => RADII.length - 1 - i).map((i) => (
              <Rect
                key={i}
                x={c - R * RADII[i]}
                y={0}
                width={2 * R * RADII[i]}
                height={STRIP_H}
                fill={i === 0 ? HEAT[0] : greys[i]}
              />
            ))}
            {/* The axis the guess rides on. */}
            <Line x1={0} y1={mid} x2={width} y2={mid} stroke="rgba(0,0,0,0.5)" strokeWidth={1} />
          </G>
          {/* Each band's limit on the axis under its edge, both sides — not the bullseye's 5%: the green says it. */}
          {BANDS.slice(0, -1).map((b, i) => (i === 0 ? null : [-1, 1].map((side) => {
            const x = c + side * R * RADII[i];
            return (
              <React.Fragment key={`${b}:${side}`}>
                <SvgText
                  x={x}
                  // Level with the price's pill.
                  y={STRIP_H + PRICE_GAP + PRICE_PILL_H / 2 + 4}
                  fill={withAlpha(p.ink, 0.55)}
                  fontSize={10}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {`${b}%`}
                </SvgText>
              </React.Fragment>
            );
          })))}
          {/* The price: a black line down the centre, into a pill with what it went for. */}
          <Line x1={c} y1={0} x2={c} y2={STRIP_H + PRICE_GAP} stroke="#000000" strokeWidth={2} />
          <Rect
            x={c - priceW / 2}
            y={STRIP_H + PRICE_GAP}
            width={priceW}
            height={PRICE_PILL_H}
            rx={PRICE_PILL_H / 2}
            ry={PRICE_PILL_H / 2}
            fill="#000000"
          />
          <SvgText
            x={c}
            y={STRIP_H + PRICE_GAP + PRICE_PILL_H / 2 + 4}
            fill={COLOR_WHITE}
            fontSize={11.5}
            fontWeight="700"
            textAnchor="middle"
          >
            {priceText}
          </SvgText>
          {/* Your guess — over the line when it's on the price. */}
          <Circle cx={dotX} cy={mid} r={DOT} fill={HEAT[landed]} stroke="#000000" strokeWidth={3} />
        </Svg>
      ) : null}
      {/* Which side is which, under the strip at its two ends. */}
      {width > 0 ? (
        <View style={styles.sides}>
          <View style={[styles.side, { backgroundColor: p.line }]}><Text style={[styles.sideText, { color: p.inkSoft }]}>Under</Text></View>
          <View style={[styles.side, { backgroundColor: p.line }]}><Text style={[styles.sideText, { color: p.inkSoft }]}>Over</Text></View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', gap: 8 },
  sides: { flexDirection: 'row', justifyContent: 'space-between' },
  // The result's pills (AuctionGame resultPill).
  side: { height: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center' },
  sideText: { fontSize: 12, fontWeight: '700' },
});
