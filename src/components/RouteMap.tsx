"use client"
import {useEffect,useMemo,useState} from 'react'
import {MapContainer,TileLayer,Polyline,GeoJSON,Marker,useMapEvents,useMap} from 'react-leaflet'
import {buffer,lineString} from '@turf/turf'
import MapViewport from '@/components/MapViewport'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
type Point={lat:number;lng:number}
function Click({onClick}:{onClick:(point:L.LatLng)=>void}){useMapEvents({click:e=>onClick(e.latlng)});return null}
function GoTo({point}:{point:Point|null}){const map=useMap();useEffect(()=>{if(point)map.setView([point.lat,point.lng],17)},[map,point]);return null}
export default function RouteMap({points,onMapClick,tolerance=50,scope='route'}:{points:Point[];onMapClick:(point:L.LatLng)=>void;tolerance?:number;scope?:string}){
 const [center,setCenter]=useState<Point|null>(null),[notice,setNotice]=useState(''),polygon=useMemo(()=>points.length>1?buffer(lineString(points.map(p=>[p.lng,p.lat])),tolerance,{units:'meters'}):null,[points,tolerance])
 function locate(){if(!window.isSecureContext||!navigator.geolocation){setNotice('La ubicación del equipo requiere HTTPS o localhost y permiso del navegador. Puedes mover el mapa manualmente.');return}setNotice('Buscando una ubicación aproximada del equipo…');navigator.geolocation.getCurrentPosition(p=>{setCenter({lat:p.coords.latitude,lng:p.coords.longitude});setNotice('Mapa centrado aproximadamente. Incertidumbre del equipo: '+p.coords.accuracy.toFixed(0)+' m. Revisa el lugar antes de dibujar.')},()=>setNotice('No se pudo obtener la ubicación. Puedes mover y acercar el mapa manualmente.'),{enableHighAccuracy:true,timeout:15000,maximumAge:0})}
 const marker=(index:number)=>L.divIcon({className:'',html:'<span style="display:grid;place-items:center;background:#225bd6;color:white;border:2px solid white;border-radius:50%;width:24px;height:24px;font:bold 11px Arial">'+(index+1)+'</span>',iconSize:[24,24],iconAnchor:[12,12]})
 return <div className="space-y-3"><div className="flex flex-wrap gap-3 items-center"><button className="button-secondary" onClick={locate}>Centrar en mi ubicación aproximada</button><p role="status" className="text-xs text-slate-500 flex-1">{notice||'Arrastra para mover el mapa y usa + o − para acercarlo.'}</p></div><div className="h-[550px] rounded-xl overflow-hidden border border-slate-200"><MapContainer center={points[0]?[points[0].lat,points[0].lng]:[-12.046374,-77.042793]} zoom={15} style={{height:'100%',width:'100%'}}><TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap contributors"/><MapViewport scope={'route:'+scope}/><GoTo point={center}/><Click onClick={onMapClick}/>{polygon&&<GeoJSON key={JSON.stringify(points)+tolerance} data={polygon} style={{color:'#cba241',weight:1,fillOpacity:0.13}}/>}{points.length>1&&<Polyline positions={points.map(p=>[p.lat,p.lng])} color="#2563eb" weight={4}/ >}{points.map((p,index)=><Marker key={index} position={[p.lat,p.lng]} icon={marker(index)} interactive={false}/>)}</MapContainer></div></div>
}

