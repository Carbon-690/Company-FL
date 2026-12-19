export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Profile = {
  id: string;
  avatar_id: number;
  username: string | null;
  display_name: string | null;
  whatsapp_number: string | null;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        // Customer clients never create profiles. The Auth trigger creates them.
        Insert: {
          id: string;
          avatar_id?: number;
          username?: string | null;
          display_name?: string | null;
          whatsapp_number?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          avatar_id?: number;
          username?: string | null;
          display_name?: string | null;
          whatsapp_number?: string | null;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
