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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      authors: {
        Row: {
          bio: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          bio?: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          bio?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      badges: {
        Row: {
          created_at: string
          description: string
          icon: string
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          icon?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          description?: string
          icon?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      book_characters: {
        Row: {
          book_id: string
          created_at: string
          id: string
          image_path: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          created_at?: string
          id?: string
          image_path?: string | null
          name: string
        }
        Update: {
          book_id?: string
          created_at?: string
          id?: string
          image_path?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_characters_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "book_listing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_characters_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      book_environments: {
        Row: {
          book_id: string
          color: string
          created_at: string
          effect: string
          id: string
          intensity: number
          name: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          color?: string
          created_at?: string
          effect?: string
          id?: string
          intensity?: number
          name: string
        }
        Update: {
          book_id?: string
          color?: string
          created_at?: string
          effect?: string
          id?: string
          intensity?: number
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_environments_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "book_listing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_environments_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      bookmarks: {
        Row: {
          book_id: string
          chapter_id: string
          created_at: string
          id: string
          note: string
          position_seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          chapter_id: string
          created_at?: string
          id?: string
          note?: string
          position_seconds?: number
          user_id: string
        }
        Update: {
          book_id?: string
          chapter_id?: string
          created_at?: string
          id?: string
          note?: string
          position_seconds?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmarks_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "book_listing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookmarks_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookmarks_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      books: {
        Row: {
          author_id: string | null
          banner_url: string | null
          category_id: string | null
          cover_url: string | null
          created_at: string
          duration_seconds: number
          featured: boolean
          id: string
          listeners_count: number
          narrator_id: string | null
          published_at: string | null
          rating_avg: number
          rating_count: number
          sample_url: string | null
          slug: string
          status: Database["public"]["Enums"]["book_status"]
          synopsis: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          banner_url?: string | null
          category_id?: string | null
          cover_url?: string | null
          created_at?: string
          duration_seconds?: number
          featured?: boolean
          id?: string
          listeners_count?: number
          narrator_id?: string | null
          published_at?: string | null
          rating_avg?: number
          rating_count?: number
          sample_url?: string | null
          slug: string
          status?: Database["public"]["Enums"]["book_status"]
          synopsis?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          banner_url?: string | null
          category_id?: string | null
          cover_url?: string | null
          created_at?: string
          duration_seconds?: number
          featured?: boolean
          id?: string
          listeners_count?: number
          narrator_id?: string | null
          published_at?: string | null
          rating_avg?: number
          rating_count?: number
          sample_url?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["book_status"]
          synopsis?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "books_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "books_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "books_narrator_id_fkey"
            columns: ["narrator_id"]
            isOneToOne: false
            referencedRelation: "narrators"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      chapter_comments: {
        Row: {
          body: string
          book_id: string
          chapter_id: string
          created_at: string
          hidden: boolean
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          book_id: string
          chapter_id: string
          created_at?: string
          hidden?: boolean
          id?: string
          user_id: string
        }
        Update: {
          body?: string
          book_id?: string
          chapter_id?: string
          created_at?: string
          hidden?: boolean
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chapter_comments_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "book_listing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chapter_comments_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chapter_comments_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chapter_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chapter_events: {
        Row: {
          chapter_id: string
          character_id: string | null
          created_at: string
          end_seconds: number
          environment_id: string | null
          id: string
          kind: string
          start_seconds: number
        }
        ComputedFields: never
        Insert: {
          chapter_id: string
          character_id?: string | null
          created_at?: string
          end_seconds: number
          environment_id?: string | null
          id?: string
          kind: string
          start_seconds: number
        }
        Update: {
          chapter_id?: string
          character_id?: string | null
          created_at?: string
          end_seconds?: number
          environment_id?: string | null
          id?: string
          kind?: string
          start_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "chapter_events_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chapter_events_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "book_characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chapter_events_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "book_environments"
            referencedColumns: ["id"]
          },
        ]
      }
      chapter_progress: {
        Row: {
          book_id: string
          chapter_id: string
          completed: boolean
          position_seconds: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          chapter_id: string
          completed?: boolean
          position_seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          book_id?: string
          chapter_id?: string
          completed?: boolean
          position_seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chapter_progress_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "book_listing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chapter_progress_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chapter_progress_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      chapters: {
        Row: {
          audio_path: string | null
          book_id: string
          created_at: string
          duration_seconds: number
          id: string
          position: number
          title: string
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          book_id: string
          created_at?: string
          duration_seconds?: number
          id?: string
          position?: number
          title: string
        }
        Update: {
          audio_path?: string | null
          book_id?: string
          created_at?: string
          duration_seconds?: number
          id?: string
          position?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "chapters_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "book_listing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chapters_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          book_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          book_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "book_listing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      home_banners: {
        Row: {
          active: boolean
          body: string
          book_id: string | null
          button_kind: string
          button_label: string
          button_url: string | null
          cover_label: string
          created_at: string
          eyebrow: string
          footnote: string
          id: string
          image_height: number | null
          image_path: string | null
          image_width: number | null
          layout: string
          position: number
          show_sample: boolean
          side_label: string
          title: string
          title_highlight: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body?: string
          book_id?: string | null
          button_kind?: string
          button_label?: string
          button_url?: string | null
          cover_label?: string
          created_at?: string
          eyebrow?: string
          footnote?: string
          id?: string
          image_height?: number | null
          image_path?: string | null
          image_width?: number | null
          layout?: string
          position?: number
          show_sample?: boolean
          side_label?: string
          title: string
          title_highlight?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          book_id?: string | null
          button_kind?: string
          button_label?: string
          button_url?: string | null
          cover_label?: string
          created_at?: string
          eyebrow?: string
          footnote?: string
          id?: string
          image_height?: number | null
          image_path?: string | null
          image_width?: number | null
          layout?: string
          position?: number
          show_sample?: boolean
          side_label?: string
          title?: string
          title_highlight?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "home_banners_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "book_listing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "home_banners_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      narrators: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          created_at: string
          display_name: string
          id: string
          show_favorites: boolean
          updated_at: string
          username: string | null
          username_changed_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          show_favorites?: boolean
          updated_at?: string
          username?: string | null
          username_changed_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          show_favorites?: boolean
          updated_at?: string
          username?: string | null
          username_changed_at?: string | null
        }
        Relationships: []
      }
      progress: {
        Row: {
          book_id: string
          chapter_id: string | null
          completed: boolean
          listened_seconds: number
          position_seconds: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          chapter_id?: string | null
          completed?: boolean
          listened_seconds?: number
          position_seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          book_id?: string
          chapter_id?: string | null
          completed?: boolean
          listened_seconds?: number
          position_seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "progress_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "book_listing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          book_id: string
          comment: string
          created_at: string
          hidden: boolean
          id: string
          rating: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          comment?: string
          created_at?: string
          hidden?: boolean
          id?: string
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          book_id?: string
          comment?: string
          created_at?: string
          hidden?: boolean
          id?: string
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "book_listing"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sponsor_banners: {
        Row: {
          active: boolean
          created_at: string
          id: string
          image_height: number
          image_path: string
          image_width: number
          link_url: string
          name: string
          placement: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          image_height: number
          image_path: string
          image_width: number
          link_url: string
          name: string
          placement: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          image_height?: number
          image_path?: string
          image_width?: number
          link_url?: string
          name?: string
          placement?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          awarded_at: string
          badge_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          badge_id: string
          user_id: string
        }
        Update: {
          awarded_at?: string
          badge_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_by: string | null
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_by?: string | null
          created_at?: string
          user_id: string
        }
        Update: {
          blocked_by?: string | null
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      book_listing: {
        Row: {
          author_id: string | null
          author_name: string | null
          banner_url: string | null
          category_id: string | null
          category_name: string | null
          category_slug: string | null
          cover_url: string | null
          created_at: string | null
          duration_seconds: number | null
          featured: boolean | null
          id: string | null
          listeners_count: number | null
          narrator_id: string | null
          narrator_name: string | null
          published_at: string | null
          rating_avg: number | null
          rating_count: number | null
          sample_url: string | null
          slug: string | null
          status: Database["public"]["Enums"]["book_status"] | null
          synopsis: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "books_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "books_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "books_narrator_id_fkey"
            columns: ["narrator_id"]
            isOneToOne: false
            referencedRelation: "narrators"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_set_review_hidden: {
        Args: { _hidden: boolean; _review_id: string }
        Returns: undefined
      }
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      generate_username: { Args: { _name: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_blocked: { Args: Record<PropertyKey, never>; Returns: boolean }
      save_progress: {
        Args: {
          _book_id: string
          _chapter_id: string
          _completed: boolean
          _listened_delta: number
          _position: number
        }
        Returns: undefined
      }
      username_reserved: { Args: { _username: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user"
      book_status: "draft" | "published"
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
      app_role: ["admin", "user"],
      book_status: ["draft", "published"],
    },
  },
} as const
