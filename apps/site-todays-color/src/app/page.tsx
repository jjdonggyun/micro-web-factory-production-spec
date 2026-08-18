import { TodaysColorTool } from "@/components/todays-color-tool";
import { getColorForDate } from "@/lib/colors";

export default function HomePage() {
  const color = getColorForDate(new Date());
  return <TodaysColorTool initialColor={color} />;
}
