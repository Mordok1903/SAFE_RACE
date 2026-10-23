"use client"
export default function PrintButton({label='Imprimir'}:{label?:string}){return <button className="button-secondary no-print" onClick={()=>window.print()}>{label}</button>}
