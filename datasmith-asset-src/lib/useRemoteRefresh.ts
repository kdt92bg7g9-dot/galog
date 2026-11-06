'use client';
import {useEffect,useRef} from 'react';
/** Refresh displayed records without replacing the page subtree or its input/filter state. */
export function useRemoteRefresh(refresh:()=>void){
 const ref=useRef(refresh);ref.current=refresh;
 useEffect(()=>{const update=()=>ref.current();window.addEventListener('assetly-remote-change',update);return()=>window.removeEventListener('assetly-remote-change',update);},[]);
}
