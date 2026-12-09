import Swal from 'sweetalert2'

/** One confirmation, only after a successful operation. No HTML from user data. */
export function notifySuccess(message:string){
 const dark=Boolean(document.querySelector('.app.dark'))
 void Swal.fire({
  titleText:message,
  imageUrl:'/loading-hen.svg',
  imageAlt:'Poule Aviculture Mali',
  imageWidth:82,
  imageHeight:82,
  width:330,
  padding:'1.25rem',
  confirmButtonText:'OK',
  confirmButtonColor:dark?'#16765b':'#095640',
  background:dark?'#152820':'#fffdf8',
  color:dark?'#f1f8f3':'#103d30',
  timer:2500,
  timerProgressBar:true,
  allowOutsideClick:true,
  customClass:{popup:'aviculture-success-popup',title:'aviculture-success-title',image:'aviculture-success-hen',confirmButton:'aviculture-success-confirm',timerProgressBar:'aviculture-success-progress'}
 })
}
