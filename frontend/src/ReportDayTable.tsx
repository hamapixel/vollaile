import './styles/report-day-table.css'

type DayRow={key:string;date:string;values:string[]}
type Props={columns:string[];rows:DayRow[];totals:string[];label:string}

/** One data source, accessible table for desktop/print, compact cards for phones. */
export default function ReportDayTable({columns,rows,totals,label}:Props){
 return <div className="report-day-layout">
  <div className="finance-day-table report-day-desktop"><table aria-label={label}>
   <thead><tr><th scope="col">Date</th>{columns.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
   <tbody>{rows.map(row=><tr key={row.key}><th scope="row">{row.date}</th>{row.values.map((v,i)=><td key={columns[i]}>{v}</td>)}</tr>)}</tbody>
   <tfoot><tr><th scope="row">Total</th>{totals.map((v,i)=><td key={columns[i]}>{v}</td>)}</tr></tfoot>
  </table></div>
  <div className="report-day-mobile" aria-label={label}>
   {rows.map(row=><article className="report-day-card" key={row.key}><h4>{row.date}</h4><dl>{columns.map((c,i)=><div key={c}><dt>{c}</dt><dd>{row.values[i]}</dd></div>)}</dl></article>)}
   <article className="report-day-card report-day-total"><h4>Total de la période</h4><dl>{columns.map((c,i)=><div key={c}><dt>{c}</dt><dd>{totals[i]}</dd></div>)}</dl></article>
  </div>
 </div>
}
