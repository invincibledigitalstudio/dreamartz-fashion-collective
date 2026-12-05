export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      model_photos: {
        Row: {
          caption: string
          created_at: string
          height: number | null
          id: string
          model_id: string
          sort_order: number
          storage_path: string
          thumb_path: string | null
          width: number | null
        }
        Insert: {
          caption?: string
          created_at?: string
          height?: number | null
          id?: string
          model_id: string
          sort_order?: number
          storage_path: string
          thumb_path?: string | null
          width?: number | null
        }
        Update: {
          caption?: string
          created_at?: string
          height?: number | null
          id?: string
          model_id?: string
          sort_order?: number
          storage_path?: string
          thumb_path?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "model_photos_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "model_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      model_profiles: {
        Row: {
          approval_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          review_note: string | null
          avatar_path: string | null
          avatar_thumb_path: string | null
          bio: string
          bust_cm: number | null
          chest_cm: number | null
          waist_cm: number | null
          hips_cm: number | null
          clothing_size: string | null
          hair_colour: string | null
          eye_colour: string | null
          birth_date: string | null
          categories: string[]
          created_at: string
          experience_years: number
          gender: string | null
          height_cm: number | null
          id: string
          instagram_url: string | null
          is_public: boolean
          show_age: boolean
          show_gender: boolean
          show_height: boolean
          skills: string[]
          updated_at: string
          website_url: string | null
        }
        Insert: {
          approval_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          review_note?: string | null
          avatar_path?: string | null
          avatar_thumb_path?: string | null
          bio?: string
          bust_cm?: number | null
          chest_cm?: number | null
          waist_cm?: number | null
          hips_cm?: number | null
          clothing_size?: string | null
          hair_colour?: string | null
          eye_colour?: string | null
          birth_date?: string | null
          categories?: string[]
          created_at?: string
          experience_years?: number
          gender?: string | null
          height_cm?: number | null
          id: string
          instagram_url?: string | null
          is_public?: boolean
          show_age?: boolean
          show_gender?: boolean
          show_height?: boolean
          skills?: string[]
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          approval_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          review_note?: string | null
          avatar_path?: string | null
          avatar_thumb_path?: string | null
          bio?: string
          bust_cm?: number | null
          chest_cm?: number | null
          waist_cm?: number | null
          hips_cm?: number | null
          clothing_size?: string | null
          hair_colour?: string | null
          eye_colour?: string | null
          birth_date?: string | null
          categories?: string[]
          created_at?: string
          experience_years?: number
          gender?: string | null
          height_cm?: number | null
          id?: string
          instagram_url?: string | null
          is_public?: boolean
          show_age?: boolean
          show_gender?: boolean
          show_height?: boolean
          skills?: string[]
          updated_at?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "model_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"] | null
          city: string | null
          country: string
          created_at: string
          full_name: string
          id: string
          state: string | null
          updated_at: string
        }
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"] | null
          city?: string | null
          country?: string
          created_at?: string
          full_name?: string
          id: string
          state?: string | null
          updated_at?: string
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"] | null
          city?: string | null
          country?: string
          created_at?: string
          full_name?: string
          id?: string
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_model_approval_queue: {
        Args: Record<PropertyKey, never>
        Returns: {
          model_id: string
          full_name: string
          city: string | null
          state: string | null
          country: string
          bio: string
          categories: string[]
          skills: string[]
          avatar_path: string | null
          approval_status: string
          submitted_at: string
        }[]
      }
      has_admin_permission: { Args: { _permission: string }; Returns: boolean }
      review_model_profile: {
        Args: { _model_id: string; _decision: string; _note?: string | null }
        Returns: undefined
      }
      get_public_model_profile: {
        Args: { _model_id: string }
        Returns: {
          age_years: number
          avatar_path: string
          bio: string
          categories: string[]
          city: string
          country: string
          experience_years: number
          full_name: string
          gender: string
          height_cm: number
          id: string
          instagram_url: string
          skills: string[]
          website_url: string
        }[]
      }
      is_model_account: { Args: { _user_id: string }; Returns: boolean }
      is_public_model: { Args: { _model_id: string }; Returns: boolean }
      my_model_file_count: { Args: never; Returns: number }
    }
    Enums: {
      account_type:
        | "model"
        | "brand"
        | "agency"
        | "photographer"
        | "makeup_artist"
        | "stylist"
        | "guardian"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_type: [
        "model",
        "brand",
        "agency",
        "photographer",
        "makeup_artist",
        "stylist",
        "guardian",
      ],
    },
  },
} as const
