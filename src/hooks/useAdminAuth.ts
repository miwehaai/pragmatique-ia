import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User, Session } from "@supabase/supabase-js";

interface AdminAuthState {
  user: User | null;
  session: Session | null;
  isAdmin: boolean;
  isLoading: boolean;
}

export const useAdminAuth = () => {
  const [state, setState] = useState<AdminAuthState>({
    user: null,
    session: null,
    isAdmin: false,
    isLoading: true,
  });
  const navigate = useNavigate();
  const isSigningOut = useRef(false);

  useEffect(() => {
    // Set up auth state listener FIRST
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
            isAdmin: false,
            isLoading: false,
          });
          return;
        }

        setState(prev => ({
          ...prev,
          session,
          user: session?.user ?? null,
        }));

        // Check admin role after auth state change using setTimeout to prevent deadlock
        if (session?.user) {
          setTimeout(() => {
            checkAdminRole(session.user.id);
          }, 0);
        } else {
          setState(prev => ({
            ...prev,
            isAdmin: false,
            isLoading: false,
          }));
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (isSigningOut.current) return;
      
      setState(prev => ({
        ...prev,
        session,
        user: session?.user ?? null,
      }));

      if (session?.user) {
        checkAdminRole(session.user.id);
      } else {
        setState(prev => ({
          ...prev,
          isLoading: false,
        }));
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const checkAdminRole = async (userId: string) => {
    if (isSigningOut.current) return;
    
    try {
      const { data, error } = await supabase.rpc('has_role', {
        _user_id: userId,
        _role: 'admin'
      });

      if (error) {
        console.error('Error checking admin role:', error);
        setState(prev => ({
          ...prev,
          isAdmin: false,
          isLoading: false,
        }));
        return;
      }

      setState(prev => ({
        ...prev,
        isAdmin: data === true,
        isLoading: false,
      }));
    } catch (error) {
      console.error('Error checking admin role:', error);
      setState(prev => ({
        ...prev,
        isAdmin: false,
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
      isAdmin: false,
      isLoading: false,
    });
    
    // Navigate immediately
    navigate("/auth");
    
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

  return {
    ...state,
    signOut,
  };
};
