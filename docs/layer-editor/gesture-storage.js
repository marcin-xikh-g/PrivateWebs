/* IndexedDB keeps Float32 weights compact; .gestj is the portable JSON copy. */
globalThis.GestureStorage={
 db:null,
 async open(){if(this.db)return this.db;this.db=await new Promise((resolve,reject)=>{const r=indexedDB.open('PrivateWebs.GestureModels',1);r.onupgradeneeded=()=>r.result.createObjectStore('library');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Baza modeli jest zablokowana.'));});return this.db;},
 async read(key='current'){const db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction('library','readonly'),r=tx.objectStore('library').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});},
 async write(value,key='current'){const db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction('library','readwrite');tx.objectStore('library').put(value,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
};
