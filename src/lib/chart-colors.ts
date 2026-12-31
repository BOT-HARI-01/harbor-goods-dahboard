import {
  CHANNEL_COLORS,
  FALLBACK_CHANNEL_COLORS,
} from "@/lib/domain/constants";

export function channelColor(channel: string, index: number): string {
  return (
    CHANNEL_COLORS[channel] ??
    FALLBACK_CHANNEL_COLORS[index % FALLBACK_CHANNEL_COLORS.length]
  );
}
