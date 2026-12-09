import { getJourney, postJourney, journeyJson, journeyFailure } from '../../../lib/learning-journey-server';
export const dynamic = 'force-dynamic';
export async function GET(req) { try { return journeyJson(await getJourney(req)); } catch (error) { return journeyFailure(error); } }
export async function POST(req) { try { return journeyJson(await postJourney(req)); } catch (error) { return journeyFailure(error); } }
