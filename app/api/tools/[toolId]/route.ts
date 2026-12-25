import { connectToDatabase } from '@/lib/mongodb';
import { apiGuestJson, apiJson } from '@/lib/api-response';
import { ASSETS_COLLECTION } from '@/types/unified-asset';
import { serializeAsset } from '@/lib/unified-assets';
import { assetToTool } from '@/lib/asset-tools';
import {
  validateAndSanitizeCustomFields,
  validateAndSanitizeCustomSections,
} from '@/lib/form-custom-elements-server';

export async function GET(
  request: Request,
  { params }: { params: { toolId: string } }
) {
  try {
    const { db } = await connectToDatabase();
    const asset = serializeAsset(
      (await db.collection(ASSETS_COLLECTION).findOne({ assetnumber: params.toolId })) as Record<string, unknown> | null
    );
    if (asset?.isTool) {
      return apiGuestJson(assetToTool(asset));
    }

    const tool = await db
      .collection('tools')
      .findOne({ assetnumber: params.toolId });

    if (!tool) {
      return apiGuestJson(
        { error: 'Tool not found' },
        { status: 404 }
      );
    }

    return apiGuestJson(tool);
  } catch (error) {
    console.error('Failed to fetch tool:', error);
    return apiJson(
      { error: 'Failed to fetch tool' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { toolId: string } }
) {
  try {
    const { toolId } = params;
    const updateData = await request.json();

    console.log('Processing update for tool:', toolId);

    const { db } = await connectToDatabase();

    // First check if the tool exists
    const existingTool = await db.collection('tools').findOne({ assetnumber: toolId });

    if (!existingTool) {
      console.error('Tool not found in database:', toolId);
      return apiJson(
        { error: `Tool ${toolId} not found` },
        { status: 404 }
      );
    }

    // Remove immutable and protected fields
    const updateFields: Record<string, unknown> = { ...updateData };
    delete updateFields._id;
    delete updateFields.assetnumber;
    delete updateFields.createdAt;

    // Add updated timestamp
    if (updateFields.customFields !== undefined) {
      const customCheck = await validateAndSanitizeCustomFields(
        db,
        'tool',
        updateFields.customFields,
        { enforceRequired: false }
      );
      if (customCheck.error) {
        return apiJson({ error: customCheck.error }, { status: 400 });
      }
      updateFields.customFields = customCheck.sanitized;
    }
    if (updateFields.customSections !== undefined) {
      const sectionsCheck = await validateAndSanitizeCustomSections(
        db,
        'tool',
        updateFields.customSections,
        { enforceRequired: false }
      );
      if (sectionsCheck.error) {
        return apiJson({ error: sectionsCheck.error }, { status: 400 });
      }
      updateFields.customSections = sectionsCheck.sanitized;
    }
    updateFields.updatedAt = new Date();

    console.log('Updating tool with fields:', updateFields);

    const updatedTool = await db.collection('tools').findOneAndUpdate(
      { assetnumber: toolId.toString() },
      { $set: updateFields },
      { 
        returnDocument: 'after'
      }
    );

    if (!updatedTool) {
      console.error('Update failed for tool:', toolId);
      return apiJson(
        { error: 'Failed to update tool' },
        { status: 500 }
      );
    }

    console.log('Tool updated successfully:', updatedTool);
    return apiJson(updatedTool);

  } catch (error) {
    console.error('Error in tool update:', error);
    return apiJson(
      { 
        error: 'Failed to update tool',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { toolId: string } }
) {
  try {
    const { toolId } = params;
    const { db } = await connectToDatabase();

    // Check if tool exists
    const existingTool = await db.collection('tools').findOne({ assetnumber: toolId });
    if (!existingTool) {
      return apiJson(
        { error: `Tool ${toolId} not found` },
        { status: 404 }
      );
    }

    // Delete the tool
    const result = await db.collection('tools').deleteOne({ assetnumber: toolId });

    if (result.deletedCount === 0) {
      return apiJson(
        { error: 'Failed to delete tool' },
        { status: 500 }
      );
    }

    return apiJson({ message: 'Tool deleted successfully' });

  } catch (error) {
    console.error('Error deleting tool:', error);
    return apiJson(
      { 
        error: 'Failed to delete tool',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
