import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User, Session } from "@supabase/supabase-js";

interface ClientUser {
  id: string;
  user_id: string;
  client_id: string;
  nom_complet: string;
  email: string;
  role_client: "admin_client" | "utilisateur" | "referent_ia" | "finance";
  telephone: string | null;
}

interface ClientAuthState {
  user: User | null;
  session: Session | null;
  clientUser: ClientUser | null;
  isLoading: boolean;
}

export const useClientAuth = () => {
  const [state, setState] = useState<ClientAuthState>({
    user: null,
    session: null,
    clientUser: null,
    isLoading: true,
  });
  const navigate = useNavigate();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setState(prev => ({
          ...prev,
          session,
          user: session?.user ?? null,
        }));

        if (session?.user) {
          setTimeout(() => {
            fetchClientUser(session.user.id);
          }, 0);
        } else {
          setState(prev => ({
            ...prev,
            clientUser: null,
            isLoading: false,
          }));
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setState(prev => ({
        ...prev,
        session,
        user: session?.user ?? null,
      }));

      if (session?.user) {
        fetchClientUser(session.user.id);
      } else {
        setState(prev => ({
          ...prev,
          isLoading: false,
        }));
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchClientUser = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("utilisateurs_client")
        .select("id, user_id, client_id, nom_complet, email, role_client, telephone")
        .eq("user_id", userId)
        .single();

      if (error) {
        console.error('Error fetching client user:', error);
        setState(prev => ({
          ...prev,
          clientUser: null,
          isLoading: false,
        }));
        return;
      }

      setState(prev => ({
        ...prev,
        clientUser: data as ClientUser,
        isLoading: false,
      }));
    } catch (error) {
      console.error('Error fetching client user:', error);
      setState(prev => ({
        ...prev,
        clientUser: null,
        isLoading: false,
      }));
    }
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (error) {
      console.error('Error signing out:', error);
    }
    // Always clear state and redirect, even if signOut fails
    setState({
      user: null,
      session: null,
      clientUser: null,
      isLoading: false,
    });
    navigate("/");
  };

  const isClientAdmin = state.clientUser?.role_client === "admin_client";
  const isReferentIA = state.clientUser?.role_client === "referent_ia";
  const isFinance = state.clientUser?.role_client === "finance";

  return {
    ...state,
    isClientAdmin,
    isReferentIA,
    isFinance,
    signOut,
  };
};
