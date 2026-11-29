// One colour per seat at the board table. Used for portraits, vote pips and pitch pings.
export const SEAT_COLORS = ['#f2c14e', '#4ec3f2', '#f07fb3', '#9fd356'] as const;

export const seatColor = (seat: number): string => SEAT_COLORS[seat % SEAT_COLORS.length]!;
export const seatColorNumber = (seat: number): number => parseInt(seatColor(seat).slice(1), 16);
