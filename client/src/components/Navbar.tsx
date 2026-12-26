import { Link, useNavigate } from "react-router-dom";
import { LogOut, Menu } from "lucide-react";
export default function Navbar({
  onToggleMobileMenu,
}: {
  onToggleMobileMenu?: () => void;
}) {
  const navigate = useNavigate();
  return (
    <header className="flex items-center gap-4 mb-7 relative z-10">
      <button
        aria-label="Open navigation menu"
        className="lg:hidden"
        onClick={onToggleMobileMenu}
      >
        <Menu />
      </button>
      <Link className="font-bold tracking-tight text-zinc-100" to="/dashboard">
        Interview Prep <span className="text-violet-400">AI</span>
      </Link>
      <button
        onClick={() => {
          localStorage.removeItem("token");
          navigate("/login", { replace: true });
        }}
        className="ml-auto text-sm inline-flex items-center gap-2 text-zinc-300 hover:text-white cursor-pointer"
      >
        <LogOut size={16} />
        Sign out
      </button>
    </header>
  );
}
