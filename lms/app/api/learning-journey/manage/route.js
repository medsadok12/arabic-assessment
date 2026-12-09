import { getJourneyManage, putJourneyManage, journeyJson, journeyFailure } from '../../../../lib/learning-journey-server';
export const dynamic = 'force-dynamic';
export async function GET(req) { try { return journeyJson(await getJourneyManage(req)); } catch (error) { return journeyFailure(error); } }
export async function PUT(req) { try { return journeyJson(await putJourneyManage(req)); } catch (error) { return journeyFailure(error); } }
