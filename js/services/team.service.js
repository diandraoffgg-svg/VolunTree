import { supabase } from "../supabase.js";

/* ==========================================
   AUTHENTICATION
   ========================================== */

async function requireUser() {

    const { data, error } =
        await supabase.auth.getUser();

    if (error || !data?.user) {

        throw new Error(
            "Authentication required."
        );

    }

    return data.user;

}

/* ==========================================
   CREATE TEAM
   ========================================== */

export async function createTeam({

    name,

    description = "",

    schoolName

}) {

    await requireUser();

    const { data, error } = await supabase.rpc(

        "create_team",

        {

            p_name: name.trim(),

            p_description: description.trim(),

            p_school_name: schoolName.trim()

        }

    );

    if (error) throw error;

    return data;

}

/* ==========================================
   JOIN TEAM
   ========================================== */

export async function joinTeam({

    inviteCode,

    schoolName

}) {

    await requireUser();

    const { data, error } = await supabase.rpc(

        "join_team",

        {

            p_invite_code:

                inviteCode.trim().toUpperCase(),

            p_school_name:

                schoolName.trim()

        }

    );

    if (error) throw error;

    return data;

}

/* ==========================================
   LEAVE TEAM
   ========================================== */

export async function leaveTeam() {

    await requireUser();

    const { data, error } = await supabase.rpc(

        "leave_team"

    );

    if (error) throw error;

    return data;

}

/* ==========================================
   GET CURRENT TEAM
   ========================================== */

export async function getMyTeam() {

    await requireUser();

    const { data, error } = await supabase.rpc(

        "get_my_team"

    );

    if (error) throw error;

    return data;

}

/* ==========================================
   TEAM LEADERBOARD
   ========================================== */

export async function getTeamLeaderboard({

    limit = 20,

    offset = 0

} = {}) {

    await requireUser();

    const { data, error } = await supabase.rpc(

        "get_team_leaderboard",

        {

            p_limit: limit,

            p_offset: offset

        }

    );

    if (error) throw error;

    return data ?? [];

}