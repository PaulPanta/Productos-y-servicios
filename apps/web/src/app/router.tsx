import { lazy } from "react"
import { createBrowserRouter, createMemoryRouter, type RouteObject } from "react-router-dom"
import ConversationPage from "../pages/ConversationPage"
import { Layout } from "./Layout"

const DictionaryPage = lazy(() => import("../pages/DictionaryPage"))
const CalibrationPage = lazy(() => import("../pages/CalibrationPage"))
const AboutPage = lazy(() => import("../pages/AboutPage"))
const NotFoundPage = lazy(() => import("../pages/NotFoundPage"))

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <ConversationPage /> },
      { path: "diccionario", element: <DictionaryPage /> },
      { path: "calibracion", element: <CalibrationPage /> },
      { path: "acerca", element: <AboutPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]

export const createAppRouter = () =>
  createBrowserRouter(routes, {
    basename: import.meta.env.BASE_URL,
  })
export const createTestRouter = (initialPath = "/") => createMemoryRouter(routes, { initialEntries: [initialPath] })