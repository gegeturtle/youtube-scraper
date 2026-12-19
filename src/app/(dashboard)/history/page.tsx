import { PageHeading } from "@/component/page-heading";
import { AppHeader } from "@/component/app-header";

export default function HistoryPage() {
  const days = ["Tuesday, December 15", "Monday, December 14", "Sunday, December 13"];
  return <><AppHeader title="History" /><section className="simple-page"><PageHeading title="History" description="A record of every digest and analysis run." action={<button className="outline-button">Export history</button>} /><div className="history-list">{days.map((day, index) => <div className="history-row" key={day}><div className="history-icon">✦</div><div><h3>{day}</h3><p>{index === 0 ? "6 videos analyzed · 4 topics" : `${index + 4} videos analyzed · ${index + 2} topics`}</p></div><span className="history-arrow">→</span></div>)}</div></section></>;
}
