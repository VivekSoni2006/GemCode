import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import projectModel from "../models/project.model.js";
import {
    deleteProject,
    getProjectById,
    updateFileTree
} from "../services/project.service.js";

const projectId = "507f1f77bcf86cd799439011";
const userId = "507f191e810c19729de860ea";
const originalFindOne = projectModel.findOne;
const originalFindOneAndUpdate = projectModel.findOneAndUpdate;
const originalFindOneAndDelete = projectModel.findOneAndDelete;

afterEach(() => {
    projectModel.findOne = originalFindOne;
    projectModel.findOneAndUpdate = originalFindOneAndUpdate;
    projectModel.findOneAndDelete = originalFindOneAndDelete;
});

test("project retrieval filters by the authenticated member", async () => {
    const project = { _id: projectId };
    projectModel.findOne = (filter) => {
        assert.deepEqual(filter, { _id: projectId, users: userId });
        return {
            populate: async (field) => {
                assert.equal(field, "users");
                return project;
            }
        };
    };

    assert.equal(await getProjectById({ projectId, userId }), project);
});

test("file-tree updates cannot match a non-member project", async () => {
    const fileTree = { "index.js": { file: { contents: "safe" } } };
    projectModel.findOneAndUpdate = async (filter, update, options) => {
        assert.deepEqual(filter, { _id: projectId, users: userId });
        assert.deepEqual(update, { fileTree });
        assert.deepEqual(options, { new: true });
        return null;
    };

    assert.equal(await updateFileTree({ projectId, userId, fileTree }), null);
});

test("project deletion cannot match a non-member project", async () => {
    projectModel.findOneAndDelete = async (filter) => {
        assert.deepEqual(filter, { _id: projectId, users: userId });
        return null;
    };

    assert.equal(await deleteProject({ projectId, userId }), null);
});
