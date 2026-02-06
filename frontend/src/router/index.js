import { createRouter,createWebHistory} from 'vue-router'
import AIView from '../views/AIView.vue'

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes:[
        {
            path:'/',
            redirect:'/ai'
        },
        {
            path:'/ai',
            name:'ai',
            component:AIView
        }
    ]
})

export default router