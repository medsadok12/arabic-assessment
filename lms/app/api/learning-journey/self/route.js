import { getSelfLearning, postSelfLearning, selfJson, selfFailure } from '../../../../lib/self-learning-server';
export const dynamic = 'force-dynamic';
export async function GET(req) { try { return selfJson(await getSelfLearning(req)); } catch (error) { return selfFailure(error); } }
export async function POST(req) { try { return selfJson(await postSelfLearning(req)); } catch (error) { return selfFailure(error); } }
