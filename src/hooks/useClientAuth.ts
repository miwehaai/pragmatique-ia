import { useState, useEffect, useRef } from "react";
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
  must_change_password: boolean;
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
  const isSigningOut = useRef(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        // If we're signing out, don't process events
        if (isSigningOut.current) {
          return;
        }

        if (event === 'SIGNED_OUT') {
          setState({
            user: null,
            session: null,
            clientUser: null,
            isLoading: false,
          });
          return;
        }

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
      if (isSigningOut.current) return;
      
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
    if (isSigningOut.current) return;
    
    try {
      const { data, error } = await supabase
        .from("utilisateurs_client")
        .select("id, user_id, client_id, nom_complet, email, role_client, telephone, must_change_password")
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
    isSigningOut.current = true;
    
    // Clear state first
    setState({
      user: null,
      session: null,
      clientUser: null,
      isLoading: false,
    });
    
    // Navigate immediately
    navigate("/");
    
    // Then sign out from Supabase
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (error) {
      console.error('Error signing out:', error);
    }
    
    // Reset flag after a delay
    setTimeout(() => {
      isSigningOut.current = false;
    }, 1000);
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
