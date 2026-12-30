import * as T from 'three';

// The Blender export groups geometry by material. Apply edits before batching
// so we can preserve the upper floors and the other furniture sharing a mesh.
function refresh(geometry) {
  geometry.attributes.position.needsUpdate=true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

function removeTriangles(mesh,inside) {
  const g=mesh.geometry, p=g.attributes.position, ids=g.index.array;
  const selected=i=>inside(p.getX(i),p.getY(i),p.getZ(i));
  const keep=[];
  for(let i=0;i<ids.length;i+=3) {
    if(selected(ids[i]) && selected(ids[i+1]) && selected(ids[i+2]))continue;
    keep.push(ids[i],ids[i+1],ids[i+2]);
  }
  if(!keep.length)mesh.removeFromParent();
  else if(keep.length<ids.length)g.setIndex(keep);
}

function shortenBookcase(stack) {
  // The shelf builder in rooms.py emits eight 899 mm bays. Retain the rear
  // two with their full-size books. Only continuous planks need shortening.
  const cut=-2*.899;
  for(const mesh of [...stack.children]) {
    const g=mesh.geometry, p=g.attributes.position, ids=g.index.array, keep=[];
    // Each wood member, spine and foil label is a twelve-triangle cuboid.
    for(let i=0;i<ids.length;i+=36) {
      let near=-Infinity, far=Infinity;
      for(let j=i;j<i+36;j++) {
        const z=p.getZ(ids[j]);
        near=Math.max(near,z);far=Math.min(far,z);
      }
      if(far>cut-.007)continue;
      for(let j=i;j<i+36;j++){
        const v=ids[j];
        if(near-far>4 && p.getZ(v)>cut)p.setZ(v,cut);
        keep.push(v);
      }
    }
    if(!keep.length)mesh.removeFromParent();
    else {g.setIndex(keep);refresh(g);}
  }
}

export function prepareLibrary(campus) {
  const building=campus.getObjectByName('Darul_Falah_|_Academic_building');
  const reading=campus.getObjectByName('Darul_Falah_|_Prayer');
  const stack=campus.getObjectByName('Research_stacks_•_east');
  if(!building || !reading || !stack || building.userData.libraryOpen)return;
  building.userData.libraryOpen=true;
  const plaster=building.children.find(m=>m.material.name==='Front / 3');
  const windows=building.children.find(m=>m.material.name==='Curtain wall 0');
  const trim=building.children.find(m=>m.material.name==='Front / 9').material;
  function box(x,y,z,w,h,d,material=plaster.material) {
    const geometry=new T.BoxGeometry(w,h,d).translate(x,y,z);
    building.add(new T.Mesh(geometry,material));
  }

  // Raise just the base of the shared ground floor partition to form a
  // lintel. Shorten the east half of the rear facade at the new hall.
  const p=plaster.geometry.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(Math.abs(x-18.65)<.06 && Math.abs(y-.90)<.005)p.setY(i,3.71);
    if(Math.abs(x-34.85)<.005 && Math.abs(z+84.46)<.10 &&
       (Math.abs(y-.135)<.005 || Math.abs(y-14.355)<.005))p.setX(i,23.17);
  }
  refresh(plaster.geometry);
  // Rebuild the right jamb and the wall over the annex. The original slab
  // and ceiling remain in place, flush with the hall at y=0.9.
  box(31.25,7.245,-84.46,7.2,14.22,.19);
  box(25.41,9.1315,-84.46,4.48,10.447,.19);
  box(25.41,.5175,-84.46,4.48,.765,.19);
  for(const z of [-76.68,-82.5]) {
    box(18.65,2.39,z,.265,2.98,.265);
    box(18.65,1.02,z,.34,.24,.34,trim);
    box(18.65,3.67,z,.36,.11,.36,trim);
  }
  removeTriangles(windows,(x,y,z)=>x>24 && x<26 && y<3.4 && z< -84.49);
  const pane=windows.geometry.attributes.position;
  for(let i=0;i<pane.count;i++){
    if(Math.abs(pane.getX(i)-27.245)<.006 && pane.getY(i)<3.4 && pane.getZ(i)< -84.49)
      pane.setX(i,27.75);
  }
  refresh(windows.geometry);
  shortenBookcase(stack);

  // Retire the former meeting set and blinds. The door, frame, OPAC desk,
  // reading tables, ceiling fixtures and woven floor runners all stay.
  for(const mesh of [...reading.children]){
    removeTriangles(mesh,(x,y,z)=>x>24.7 && z< -81.4 && y<3.25);
  }
  campus.updateMatrixWorld(true);
}
