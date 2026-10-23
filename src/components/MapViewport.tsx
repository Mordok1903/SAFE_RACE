"use client"
import {useEffect} from 'react'
import {useMap} from 'react-leaflet'
import {useWorkspaceOwner} from '@/components/WorkspaceProvider'
import {workspaceKey} from '@/lib/drafts'
export default function MapViewport({scope}:{scope:string}){
 const map=useMap(),owner=useWorkspaceOwner()
 useEffect(()=>{
  if(!owner)return
  const key=workspaceKey(owner,'map:'+scope)
  try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&Number.isFinite(saved.lat)&&Math.abs(saved.lat)<=90&&Number.isFinite(saved.lng)&&Math.abs(saved.lng)<=180&&Number.isInteger(saved.zoom)&&saved.zoom>=0&&saved.zoom<=22)map.setView([saved.lat,saved.lng],saved.zoom,{animate:false})}catch{}
  function save(){const point=map.getCenter();try{localStorage.setItem(key,JSON.stringify({lat:point.lat,lng:point.lng,zoom:map.getZoom()}))}catch{}}
  map.on('moveend',save)
  return()=>{map.off('moveend',save)}
 },[map,owner,scope])
 return null
}

