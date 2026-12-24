import { assetUrl } from "@/modules/editor/studio/model";
import { money } from "@/modules/calendar/model";
import { kinds, net, type Entry, type Range } from "./model";

export type Report={title:string;filename?:string;range:Range;columns:string[];rows:(string|number)[][];highlights:[string,string][];chart?:{label:string;value:number}[];brand:{name:string;logo:string}};
export const entryColumns=["Data","Descrição","Tipo","Categoria","Plataforma","Bruto (R$)","Comissões (R$)","Líquido (R$)"];
export const entryRow=(entry:Entry)=>[entry.competence,entry.description,kinds[entry.kind],entry.category,entry.platform,entry.gross/100,entry.fee/100,net(entry)/100];

function download(blob:Blob,name:string){
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),10000);
}

export async function exportReport(report:Report,format:"csv"|"xlsx"|"pdf"){
  const filename=`${report.filename ?? "financeiro"}-${report.range.from}-${report.range.until}.${format}`;
  if(format==="csv"){
    const cell=(value:string|number)=>{
      if(typeof value==="number")return String(value).replace(".",",");
      const safe=/^[\s]*[=+@-]|^[\t\r\n]/.test(value)?"'"+value:value;
      return '"'+safe.replaceAll('"','""')+'"';
    };
    const csv=[report.columns,...report.rows].map(row=>row.map(cell).join(";")).join("\r\n");
    download(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}),filename);return;
  }
  if(format==="xlsx"){
    const {Workbook}=await import("exceljs");
    const file=new Workbook(), overview=file.addWorksheet("Resumo"), sheet=file.addWorksheet("Dados");
    overview.addRow([report.brand.name||"Arnaldo Hub",report.title]);
    overview.addRow(["Período",report.range.from,report.range.until]);
    report.highlights.forEach(row=>overview.addRow(row));
    sheet.addRow(report.columns);
    report.rows.forEach(row=>sheet.addRow(row));
    sheet.getRow(1).font={bold:true};
    sheet.columns.forEach(column=>{column.width=24;});
    const data=await file.xlsx.writeBuffer();
    download(new Blob([new Uint8Array(data)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),filename);return;
  }
  const {jsPDF}=await import("jspdf");
  const pdf=new jsPDF({orientation:"landscape"});
  const width=pdf.internal.pageSize.getWidth(),height=pdf.internal.pageSize.getHeight();
  const theme=getComputedStyle(document.documentElement);
  const tone=(name:string)=>theme.getPropertyValue(name).trim();
  pdf.setFillColor(tone("--paper-tint"));pdf.rect(0,0,width,38,"F");
  pdf.setFont("helvetica","bold");pdf.setTextColor(tone("--primary"));pdf.setFontSize(18);pdf.text(report.title,12,16);
  pdf.setFont("helvetica","normal");pdf.setFontSize(10);pdf.setTextColor(tone("--paper-ink"));
  pdf.text([report.brand.name||"Arnaldo Hub",`${report.range.from} a ${report.range.until}`],12,24);
  if(report.brand.logo){
    try {
      const image=await createImageBitmap(await (await fetch(assetUrl(report.brand.logo))).blob());
      const canvas=document.createElement("canvas");
      const scale=Math.min(1,240/Math.max(image.width,image.height));
      canvas.width=image.width*scale;canvas.height=image.height*scale;
      canvas.getContext("2d")?.drawImage(image,0,0,canvas.width,canvas.height);
      const size=Math.min(32/canvas.width,23/canvas.height);
      pdf.addImage(canvas.toDataURL("image/png"),"PNG",width-48,7,canvas.width*size,canvas.height*size);
      image.close();
    } catch { /* A missing logo does not prevent reporting. */ }
  }
  let y=47;
  pdf.setTextColor(tone("--paper-ink"));pdf.setFontSize(10);
  report.highlights.forEach(([label,value],index)=>{
    pdf.text(`${label}: ${value}`,12+(index%3)*(width-24)/3,y+Math.floor(index/3)*7);
  });
  y+=Math.ceil(report.highlights.length/3)*7+5;
  if(report.chart?.length){
    const chart=report.chart.slice(0,6),max=Math.max(1,...chart.map(row=>Math.abs(row.value)));
    chart.forEach((row,index)=>{
      const line=y+index*6;
      pdf.text(row.label.slice(0,28),12,line);
      pdf.setFillColor(tone(row.value<0?"--danger":"--primary"));
      pdf.rect(76,line-3,Math.abs(row.value)/max*95,3,"F");
      pdf.text(money(row.value),175,line);
    });
    y+=chart.length*6+6;
  }
  const column=(width-24)/report.columns.length;
  function header(){
    pdf.setFillColor(tone("--paper-line"));pdf.rect(12,y-4,width-24,6,"F");pdf.setFont("helvetica","bold");
    report.columns.forEach((label,i)=>pdf.text(label,13+i*column,y,{maxWidth:column-2}));
    pdf.setFont("helvetica","normal");y+=8;
  }
  pdf.setFontSize(report.columns.length>9?7:8);header();
  report.rows.forEach((row,index)=>{
    if(y>height-14){pdf.addPage();y=15;header();}
    if(index%2===0){pdf.setFillColor(tone("--paper-tint"));pdf.rect(12,y-4,width-24,6,"F");}
    row.forEach((value,i)=>{const s=String(value);const lines=pdf.splitTextToSize(s,column-2) as string[];pdf.text(lines[0]??"",13+i*column,y);});
    y+=6;
  });
  pdf.save(filename);
}
