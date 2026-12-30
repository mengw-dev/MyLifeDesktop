import {defineStore} from 'pinia'
// One unlocked book owns the entire renderer session.
export const useAuthStore=defineStore('bookOwner',()=>({
 user:{id:'1',username:'本机',nickname:'我的年鉴',trial:false},generation:1,isLoggedIn:true,displayName:'我的年鉴'
}))
