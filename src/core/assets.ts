// Android and iOS start at the origin root. GitHub Pages serves under the repository name.
export const asset=(file:string)=>new URL(import.meta.env.BASE_URL+file,document.baseURI).href
export const pages=import.meta.env?.MODE==='pages'
