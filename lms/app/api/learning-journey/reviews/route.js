import { getJourneyReviews, journeyJson, journeyFailure } from '../../../../lib/learning-journey-server';
export const dynamic = 'force-dynamic';
export async function GET(req) { try { return journeyJson(await getJourneyReviews(req)); } catch (error) { return journeyFailure(error); } }
