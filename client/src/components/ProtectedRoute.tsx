import { Navigate, Outlet, useLocation } from "react-router-dom"
import { Loader2Icon } from "lucide-react"
import { useAuth } from "../hooks/useAuth"

type Props = {
  adminOnly?: boolean
}

const ProtectedRoute = ({ adminOnly = false }: Props) => {
  const { user, loading } = useAuth()
  const location = useLocation()

  // still checking the saved token: wait, do not redirect yet
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2Icon className="size-8 animate-spin text-app-green" />
      </div>
    )
  }

  // not logged in: go to login
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  // admin page but the user is not an admin: go home
  if (adminOnly && user.role !== "admin") {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

export default ProtectedRoute